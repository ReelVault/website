import type { PluginLocalizedText, PluginSchemaAction, PluginUiSchemaSurface } from "@reelvault/sdk/plugin";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { reelvault } from "@/client/client";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { safeInternalPath } from "@/utils/safe-link";
import { toast } from "@/utils/toast-facade";
import { lazyTranslateErrorIfCurrent } from "@/utils/translate-error-lazy";
import { isRecord } from "@/utils/type-guards";
import { usePluginDialogController } from "../plugin-dialog-context";
import { actionConfirmation, resolveLabel, resolveTemplate, type SchemaScope } from "./binding";
import { bumpSchemaRefresh, subscribeSchemaRefresh } from "./refresh-bus";
import { collectSchemaDefaults, mergeSchemaDefaults } from "./schema-defaults";

export interface SchemaRuntime {
	scope: SchemaScope;
	dataLoading: boolean;
	dataErrors: Record<string, string>;
	setField: (name: string, value: unknown) => void;
	runAction: (action: PluginSchemaAction, scope: SchemaScope) => void;
}

function toStringRecord(value: unknown): Record<string, string> | undefined {
	if (!isRecord(value)) return undefined;

	const result: Record<string, string> = {};
	for (const [key, entry] of Object.entries(value)) {
		if (typeof entry === "string") result[key] = entry;
	}

	return result;
}

/** Resolves a localized plugin label for toasts/confirmations — module scope: captures nothing. */
function toastText(value: PluginLocalizedText, scope: SchemaScope): string {
	return resolveLabel(value, scope);
}

type NavigateFn = ReturnType<typeof useNavigate>;

/** Schema-declared destinations are untrusted: root-relative app paths only, anything else is a no-op. */
function navigateToInternalPath(navigate: NavigateFn, href: string): void {
	const safeHref = safeInternalPath(href);
	if (safeHref !== undefined) detach(navigate({ href: safeHref }));
}

export function useSchemaRuntime(
	pluginId: string,
	schema: PluginUiSchemaSurface,
	context: SchemaScope["context"],
	onClose: (() => void) | undefined,
): SchemaRuntime {
	const navigate = useNavigate();
	const { openDialog } = usePluginDialogController();

	const emptyScope: SchemaScope = { form: {}, data: {}, context };
	const [formValues, setFormValues] = useState<Record<string, unknown>>(() => collectSchemaDefaults(schema.body, emptyScope));
	const [dataValues, setDataValues] = useState<Record<string, unknown>>({});
	// The surface is keyed by plugin, so the mount-time load starts already in the loading state.
	const [dataLoading, setDataLoading] = useState(() => Object.keys(schema.data ?? {}).length > 0);
	const [dataErrors, setDataErrors] = useState<Record<string, string>>({});
	const scopeRef = useRef<SchemaScope>({ form: formValues, data: dataValues, context });
	const contextRef = useRef(context);
	const isMountedRef = useRef(true);
	/** Fields the user edited — data-driven defaults must never overwrite them. */
	const touchedFieldsRef = useRef<Set<string>>(new Set());
	// Monotonic ids so a slower earlier load cannot overwrite a newer one, and an
	// unmounted surface never writes state. Data is guarded per source: reloading
	// one source must not discard an in-flight result of another.
	const loadRequestIdRef = useRef(0);
	const sourceRequestIdsRef = useRef(new Map<string, number>());
	// Identifies this surface on the refresh bus.
	const [surfaceToken] = useState(() => ({}));

	useEffect(() => {
		isMountedRef.current = true;

		return () => {
			isMountedRef.current = false;
		};
	}, []);

	const allSourceNames = Object.keys(schema.data ?? {});

	const loadSources = async (names: string[], scope: SchemaScope): Promise<void> => {
		const sources = schema.data;
		if (!sources || names.length === 0) return;

		const requestId = ++loadRequestIdRef.current;
		const isLatest = (): boolean => isMountedRef.current && requestId === loadRequestIdRef.current;
		for (const name of names) sourceRequestIdsRef.current.set(name, requestId);

		await Promise.all(
			names.map(async (name) => {
				const source = sources[name];
				if (!source) return;

				const isLatestFor = (): boolean => isMountedRef.current && sourceRequestIdsRef.current.get(name) === requestId;

				try {
					const query = toStringRecord(resolveTemplate(source.query ?? {}, scope));
					const path = String(resolveTemplate(source.path, scope));
					const result = await reelvault.plugins.call(pluginId, path, query ? { query } : undefined);
					if (!isLatestFor()) return;

					setDataValues((previous) => ({ ...previous, [name]: result }));
					setDataErrors((previous) => ({ ...previous, [name]: "" }));
				} catch (error) {
					if (!isLatestFor()) return;

					// A refresh or unmount during the catalog import makes this
					// result stale; the guard is checked again after the await.
					const message = await lazyTranslateErrorIfCurrent(error, m.plugins_schema_load_failed(), isLatestFor);
					if (message === null) return;

					setDataErrors((previous) => ({ ...previous, [name]: message }));
				}
			}),
		).finally(() => {
			if (isLatest()) setDataLoading(false);
		});
	};

	/** Shows the loading state, then reloads; a surface without sources never shows it. */
	const reloadSources = (names: string[], scope: SchemaScope): void => {
		if (!schema.data || names.length === 0) return;

		setDataLoading(true);
		detach(loadSources(names, scope));
	};

	const setField = (name: string, value: unknown): void => {
		touchedFieldsRef.current.add(name);
		setFormValues((previous) => ({ ...previous, [name]: value }));
	};

	// Keep the latest context available to the defaults merge without making the
	// effect re-run for a fresh object identity on every render.
	useLayoutEffect(() => {
		contextRef.current = context;
	});

	// Defaults referencing `{{data.*}}` cannot resolve at mount; fill them for
	// untouched fields once (and whenever) the data sources arrive.
	useEffect(() => {
		setFormValues((previous) =>
			mergeSchemaDefaults(
				schema.body,
				previous,
				{ form: previous, data: dataValues, context: contextRef.current },
				touchedFieldsRef.current,
			),
		);
	}, [dataValues, schema.body]);

	const refresh = (scope: SchemaScope, sources?: string[]): void => {
		reloadSources(sources && sources.length > 0 ? sources : allSourceNames, scope);
	};

	/** Shared request lifecycle: call the plugin, report, refresh this and sibling surfaces, then close. */
	const runRequest = (
		path: string,
		callOptions: NonNullable<Parameters<typeof reelvault.plugins.call>[2]>,
		action: Extract<PluginSchemaAction, { type: "submit" | "call" | "delete" }>,
		scope: SchemaScope,
	): void => {
		detach(
			(async () => {
				try {
					await reelvault.plugins.call(pluginId, path, callOptions);
					if (action.successToast) toast.success(toastText(action.successToast, scope));

					refresh(scope, action.refresh);
					bumpSchemaRefresh(surfaceToken);
					if (action.close) onClose?.();
				} catch (error) {
					// The surface can close while the catalog loads; do not toast
					// into a detached view.
					const message = await lazyTranslateErrorIfCurrent(error, m.plugins_schema_request_failed(), () => isMountedRef.current);
					if (message === null) return;

					toast.error(message);
				}
			})(),
		);
	};

	const runAction = (action: PluginSchemaAction, scope: SchemaScope): void => {
		switch (action.type) {
			case "submit": {
				const body = resolveTemplate({ ...scope.form, ...action.body }, scope);
				runRequest(
					String(resolveTemplate(action.path, scope)),
					{
						method: action.method ?? "POST",
						body: isRecord(body) ? body : undefined,
					},
					action,
					scope,
				);

				return;
			}
			case "call":
			case "delete": {
				const method = action.type === "delete" ? "DELETE" : (action.method ?? "POST");

				const path = String(resolveTemplate(action.path, scope));
				const query = action.type === "call" ? toStringRecord(resolveTemplate(action.query ?? {}, scope)) : undefined;
				const body = action.type === "call" && action.body ? resolveTemplate(action.body, scope) : undefined;
				runRequest(
					path,
					{
						method,
						...(query ? { query } : {}),
						...(isRecord(body) ? { body } : {}),
					},
					action,
					scope,
				);

				return;
			}
			case "navigate":
				navigateToInternalPath(navigate, String(resolveTemplate(action.to, scope)));

				return;
			case "openDialog": {
				const params = toStringRecord(resolveTemplate(action.params ?? scope.context.params, scope));
				openDialog({
					pluginId,
					dialog: action.dialog,
					params,
					...(scope.context.player ? { player: scope.context.player } : {}),
				});

				return;
			}
			case "close":
				onClose?.();

				return;
			case "toast": {
				const message = toastText(action.message, scope);
				if (action.level === "error") toast.error(message);
				else if (action.level === "success") toast.success(message);
				else toast.info(message);

				return;
			}
			case "refresh":
				refresh(scope, action.sources);

				return;
			default:
				return;
		}
	};

	const runActionRef = useRef(runAction);

	// Load data sources, run mount actions once, and refresh when a sibling
	// surface mutates data (cross-surface consistency).
	const mountSchema = () => {
		const scope: SchemaScope = { form: formValues, data: {}, context };
		detach(loadSources(allSourceNames, scope));
		// An action that asks for confirmation waits for the button; nothing runs it on mount.
		for (const action of schema.onMount ?? []) {
			if (actionConfirmation(action) === undefined) runActionRef.current(action, scope);
		}
	};
	const refreshSources = () => {
		reloadSources(allSourceNames, scopeRef.current);
	};

	// The mount-only effect below reaches the latest handlers through this ref, so it runs once per mount.
	const handlersRef = useRef<{ mount: () => void; refresh: () => void } | null>(null);
	useEffect(() => {
		runActionRef.current = runAction;
		scopeRef.current = { form: formValues, data: dataValues, context };
		handlersRef.current = { mount: mountSchema, refresh: refreshSources };
	});

	useEffect(() => {
		handlersRef.current?.mount();

		return subscribeSchemaRefresh((origin) => {
			// The surface that ran the action already refreshed the sources it named.
			if (origin !== surfaceToken) handlersRef.current?.refresh();
		});
	}, [surfaceToken]);

	return {
		scope: { form: formValues, data: dataValues, context },
		dataLoading,
		dataErrors,
		setField,
		runAction,
	};
}
