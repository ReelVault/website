import type {
	PluginLocalizedText,
	PluginSchemaAction,
	PluginSchemaFieldNode,
	PluginSchemaNode,
	PluginUiSchemaSurface,
} from "@reelvault/sdk/plugin";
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
import { evaluateCondition, resolveLabel, resolveTemplate, type SchemaScope } from "./binding";
import { bumpSchemaRefresh, subscribeSchemaRefresh } from "./refresh-bus";
import { childLists, collectSchemaDefaults, mergeSchemaDefaults } from "./schema-defaults";

export interface SchemaRuntime {
	scope: SchemaScope;
	dataLoading: boolean;
	dataErrors: Record<string, string>;
	actionPending: boolean;
	setField: (name: string, value: unknown) => void;
	runAction: (action: PluginSchemaAction, scope: SchemaScope) => Promise<void> | void;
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

/** `dataErrors` key carrying the submit-validation message into the surface alert. */
const REQUIRED_ERROR_KEY = "validation";

/** A required number must be finite and inside its declared range; other inputs need a non-blank value. */
function isMissingRequiredValue(node: PluginSchemaFieldNode, value: unknown): boolean {
	if (node.input === "number") {
		let numeric = Number.NaN;
		if (typeof value === "number") numeric = value;
		else if (typeof value === "string" && value.trim() !== "") numeric = Number(value);

		if (!Number.isFinite(numeric)) return true;
		if (node.min !== undefined && numeric < node.min) return true;
		if (node.max !== undefined && numeric > node.max) return true;

		return false;
	}

	if (typeof value === "string") return value.trim() === "";
	if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") return false;

	return value === null || value === undefined;
}

/**
 * Labels of the visible required fields a `submit` would send empty. Switches
 * always carry a value; fields hidden by their own condition or by an untaken
 * `if` branch are not visible and never block submission.
 */
function missingRequiredLabels(nodes: PluginSchemaNode[], scope: SchemaScope): string[] {
	const labels: string[] = [];
	const walk = (list: PluginSchemaNode[]): void => {
		for (const node of list) {
			if (node.type === "field") {
				if (!node.required || node.input === "switch" || node.input === "checkbox") continue;
				if (node.hiddenIf && evaluateCondition(node.hiddenIf, scope)) continue;
				if (isMissingRequiredValue(node, scope.form[node.name])) labels.push(resolveLabel(node.label, scope));

				continue;
			}

			if (node.type === "if") {
				const branch = evaluateCondition(node.condition, scope) ? node.content : node.otherwise;
				if (branch) walk(branch);

				continue;
			}

			for (const children of childLists(node)) walk(children);
		}
	};
	walk(nodes);

	return labels;
}

/** The alert message for a blocked submit, or `undefined` when every visible required field is valid. */
function submitValidationError(schema: PluginUiSchemaSurface, scope: SchemaScope): string | undefined {
	const missing = missingRequiredLabels(schema.body, scope);

	return missing.length > 0 ? m.plugins_schema_required_missing({ fields: missing.join(", ") }) : undefined;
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
	const [actionPending, setActionPending] = useState(false);
	// Synchronous mirror of actionPending: a second submit/call/delete in the
	// same tick (before the disabled state commits) must already be blocked.
	const activeActionRequestsRef = useRef(0);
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

	/**
	 * Shared request lifecycle: call the plugin, report, refresh this and
	 * sibling surfaces, then close. Resolves only after the mutation settles
	 * (errors are toasted here, never rethrown) so a confirmation dialog can
	 * await it and stay open — with its pending state — for the whole flight.
	 * While one request is in flight, parallel submit/call/delete are blocked.
	 */
	const runRequest = async (
		path: string,
		callOptions: NonNullable<Parameters<typeof reelvault.plugins.call>[2]>,
		action: Extract<PluginSchemaAction, { type: "submit" | "call" | "delete" }>,
		scope: SchemaScope,
	): Promise<void> => {
		if (activeActionRequestsRef.current > 0) return;

		activeActionRequestsRef.current += 1;
		setActionPending(true);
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
			if (message !== null) toast.error(message);
		} finally {
			activeActionRequestsRef.current -= 1;
			if (activeActionRequestsRef.current === 0) setActionPending(false);
		}
	};

	/**
	 * The host owns the schema's `required` contract: an empty required field
	 * blocks the request and names the fields in the surface alert.
	 */
	const runSubmit = (action: Extract<PluginSchemaAction, { type: "submit" }>, scope: SchemaScope): Promise<void> | void => {
		const validationError = submitValidationError(schema, scope);
		setDataErrors((previous) => {
			if (validationError !== undefined) return { ...previous, [REQUIRED_ERROR_KEY]: validationError };
			if (previous[REQUIRED_ERROR_KEY]) return { ...previous, [REQUIRED_ERROR_KEY]: "" };

			return previous;
		});
		if (validationError !== undefined) return;

		const body = resolveTemplate({ ...scope.form, ...action.body }, scope);

		return runRequest(
			String(resolveTemplate(action.path, scope)),
			{
				method: action.method ?? "POST",
				body: isRecord(body) ? body : undefined,
			},
			action,
			scope,
		);
	};

	const runAction = (action: PluginSchemaAction, scope: SchemaScope): Promise<void> | void => {
		switch (action.type) {
			case "submit":
				return runSubmit(action, scope);
			case "call":
			case "delete": {
				const method = action.type === "delete" ? "DELETE" : (action.method ?? "POST");

				const path = String(resolveTemplate(action.path, scope));
				const query = action.type === "call" ? toStringRecord(resolveTemplate(action.query ?? {}, scope)) : undefined;
				const body = action.type === "call" && action.body ? resolveTemplate(action.body, scope) : undefined;

				return runRequest(
					path,
					{
						method,
						...(query ? { query } : {}),
						...(isRecord(body) ? { body } : {}),
					},
					action,
					scope,
				);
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
		// Only a refresh may run on mount (it reloads the sources just loaded above). Every other
		// action — submit/call/delete included, with or without a confirmation text — waits for
		// the user: merely opening a surface must never mutate server state.
		for (const action of schema.onMount ?? []) {
			if (action.type === "refresh") detach(Promise.resolve(runActionRef.current(action, scope)));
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
		actionPending,
		setField,
		runAction,
	};
}
