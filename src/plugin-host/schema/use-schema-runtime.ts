import type {
	PluginLocalizedText,
	PluginSchemaAction,
	PluginSchemaDataSource,
	PluginSchemaFieldNode,
	PluginSchemaNode,
	PluginUiSchemaSurface,
} from "@reelvault/sdk/plugin";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { reelvault } from "@/client/client";
import { pluginKeys } from "@/client/utils/query-keys";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { safeInternalPath } from "@/utils/safe-link";
import { toast } from "@/utils/toast-facade";
import { lazyTranslateError, lazyTranslateErrorIfCurrent } from "@/utils/translate-error-lazy";
import { isRecord } from "@/utils/type-guards";
import { usePluginDialogController } from "../plugin-dialog-context";
import { evaluateCondition, resolveLabel, resolveTemplate, type SchemaScope } from "./binding";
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

/** A data source with its templates resolved against one scope snapshot. */
interface ResolvedSourceSpec {
	path: string;
	query: Record<string, string> | undefined;
}

/** Resolves one source's path/query templates against `scope` (the same resolution the loader always used). */
function resolveSourceSpec(source: PluginSchemaDataSource, scope: SchemaScope): ResolvedSourceSpec {
	return {
		path: String(resolveTemplate(source.path, scope)),
		query: toStringRecord(resolveTemplate(source.query ?? {}, scope)),
	};
}

/** Resolves every declared source of a surface against `scope`. */
function resolveSourceSpecs(schema: PluginUiSchemaSurface, scope: SchemaScope): Record<string, ResolvedSourceSpec> {
	const resolved: Record<string, ResolvedSourceSpec> = {};
	for (const [name, source] of Object.entries(schema.data ?? {})) resolved[name] = resolveSourceSpec(source, scope);

	return resolved;
}

/** Structural equality of two resolved specs (query key order follows the declared template). */
function sourceSpecsEqual(left: ResolvedSourceSpec, right: ResolvedSourceSpec): boolean {
	return left.path === right.path && JSON.stringify(left.query ?? {}) === JSON.stringify(right.query ?? {});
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
	const queryClient = useQueryClient();

	const emptyScope: SchemaScope = { form: {}, data: {}, context };
	const [formValues, setFormValues] = useState<Record<string, unknown>>(() => collectSchemaDefaults(schema.body, emptyScope));
	/** Submit-validation message (`dataErrors.validation`); source load errors come from the queries below. */
	const [validationError, setValidationError] = useState<string | undefined>();
	const [actionPending, setActionPending] = useState(false);
	// Synchronous mirror of actionPending: a second submit/call/delete in the
	// same tick (before the disabled state commits) must already be blocked.
	const activeActionRequestsRef = useRef(0);
	const contextRef = useRef(context);
	const isMountedRef = useRef(true);
	/** Fields the user edited — data-driven defaults must never overwrite them. */
	const touchedFieldsRef = useRef<Set<string>>(new Set());
	// The surface is keyed by plugin, so its schema is fixed per mount. Sources are
	// resolved against this snapshot (mount scope, re-resolved only on refresh):
	// editing a form field must not refetch a form-parameterized source — the
	// plugins' explicit `refresh` actions drive that, as before.
	const [resolvedSources, setResolvedSources] = useState<Record<string, ResolvedSourceSpec>>(() => {
		const form = collectSchemaDefaults(schema.body, emptyScope);

		return resolveSourceSpecs(schema, { form, data: {}, context });
	});
	const resolvedSourcesRef = useRef(resolvedSources);

	useEffect(() => {
		isMountedRef.current = true;

		return () => {
			isMountedRef.current = false;
		};
	}, []);

	const declaredSources = Object.entries(schema.data ?? {});
	const allSourceNames = declaredSources.map(([name]) => name);

	// Each source is one cached query keyed by its resolved endpoint, so surfaces
	// reading the same source share one request and a reopened dialog reuses the
	// cache until it goes stale or a mutation invalidates it. The query fn throws
	// the already-translated message: the surface contract is the `dataErrors`
	// string, and a superseded key's error lands in its own (unobserved) entry.
	const queries = useQueries({
		queries: declaredSources.map(([name, declared]) => {
			const spec = resolvedSources[name] ?? resolveSourceSpec(declared, { form: {}, data: {}, context });

			return {
				queryKey: pluginKeys.schemaSource(pluginId, spec.path, spec.query ?? {}),
				queryFn: async () => {
					try {
						// A plugin route with an empty body resolves `undefined`, which
						// React Query rejects as cache data — normalize it to `null`.
						const result = await reelvault.plugins.call(pluginId, spec.path, spec.query ? { query: spec.query } : undefined);

						return result ?? null;
					} catch (error) {
						throw new Error(await lazyTranslateError(error, m.plugins_schema_load_failed()), { cause: error });
					}
				},
				// One attempt, as the hand-rolled loader made: the surface shows the
				// error instead of silently retrying behind the spinner.
				retry: false,
				staleTime: 60_000,
			};
		}),
	});

	const dataValues: Record<string, unknown> = {};
	const dataErrors: Record<string, string> = {};
	declaredSources.forEach(([name], index) => {
		const query = queries[index];
		if (query?.data !== undefined) dataValues[name] = query.data;
		if (query?.error) dataErrors[name] = query.error instanceof Error ? query.error.message : m.plugins_schema_load_failed();
	});
	if (validationError !== undefined) dataErrors[REQUIRED_ERROR_KEY] = validationError;
	// Any in-flight source read (first load or refresh refetch) shows the spinner.
	const dataLoading = queries.some((query) => query.isFetching);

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
	// untouched fields once (and whenever) the data sources arrive. `dataValues`
	// is rebuilt from the queries each render, so the effect depends on its
	// serialized snapshot (stable while the content is) and parses it back; the
	// merge returns the previous form object unchanged when no default moved, so
	// React bails out instead of looping.
	const serializedDataValues = JSON.stringify(dataValues);
	useEffect(() => {
		const parsed: unknown = JSON.parse(serializedDataValues);
		const data = isRecord(parsed) ? parsed : {};
		setFormValues((previous) =>
			mergeSchemaDefaults(schema.body, previous, { form: previous, data, context: contextRef.current }, touchedFieldsRef.current),
		);
	}, [schema.body, serializedDataValues]);

	/**
	 * Re-resolves the named sources (or every source when none are named) against
	 * `scope` and stores the new snapshot. A changed spec fetches under its new key
	 * on the next render; an unchanged spec is force-refetched by invalidating its
	 * path. Modes: `local` (explicit refresh action — unchanged paths of this
	 * surface only), `declared` (a mutation's named refresh list — the previous
	 * and re-resolved paths of every named source go stale, so sibling surfaces
	 * holding another query variant of a named path refetch too; names this
	 * surface does not declare belong to siblings and cannot be mapped to a
	 * path here, so the plugin's sources go stale as a whole), `all` (a mutation
	 * without a refresh list — the plugin's sources go stale).
	 */
	const refreshSources = (scope: SchemaScope, requested: string[] | undefined, mode: "local" | "declared" | "all"): void => {
		const declared = schema.data;
		if (!declared) return;

		const names = requested && requested.length > 0 ? requested : allSourceNames;
		const specs: Record<string, ResolvedSourceSpec> = {};
		const unchangedPaths = new Set<string>();
		const declaredPaths = new Set<string>();
		let hasUnknown = false;
		for (const name of names) {
			const source = declared[name];
			if (!source) {
				hasUnknown = true;
				continue;
			}

			const spec = resolveSourceSpec(source, scope);
			specs[name] = spec;
			const previous = resolvedSourcesRef.current[name];
			if (previous && sourceSpecsEqual(previous, spec)) unchangedPaths.add(spec.path);
			declaredPaths.add(spec.path);
			if (previous) declaredPaths.add(previous.path);
		}

		if (Object.keys(specs).length > 0) {
			resolvedSourcesRef.current = { ...resolvedSourcesRef.current, ...specs };
			setResolvedSources(resolvedSourcesRef.current);
		}

		if (mode === "all" || (mode === "declared" && hasUnknown)) {
			detach(queryClient.invalidateQueries({ queryKey: pluginKeys.schemaSourceAll(pluginId) }));

			return;
		}

		const paths = mode === "declared" ? declaredPaths : unchangedPaths;
		if (paths.size > 0) {
			detach(
				Promise.all([...paths].map((path) => queryClient.invalidateQueries({ queryKey: pluginKeys.schemaSourcePath(pluginId, path) }))),
			);
		}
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

			// Fire-and-forget like the reload it replaces: the surface closes now,
			// sibling surfaces refetch from their invalidated cache entries.
			if (action.refresh && action.refresh.length > 0) refreshSources(scope, action.refresh, "declared");
			else refreshSources(scope, undefined, "all");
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
		const nextValidationError = submitValidationError(schema, scope);
		setValidationError(nextValidationError);
		if (nextValidationError !== undefined) return;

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
				refreshSources(scope, action.sources, "local");

				return;
			default:
				return;
		}
	};

	const runActionRef = useRef(runAction);

	// Data sources load through their queries above; mount runs only the refresh
	// actions. Every other action — submit/call/delete included, with or without a
	// confirmation text — waits for the user: merely opening a surface must never
	// mutate server state.
	const mountRefreshActions = () => {
		const scope: SchemaScope = { form: formValues, data: {}, context };
		for (const action of schema.onMount ?? []) {
			if (action.type === "refresh") detach(Promise.resolve(runActionRef.current(action, scope)));
		}
	};

	// The mount-only effect below reaches the latest handler through this ref, so it runs once per mount.
	const handlersRef = useRef<{ mount: () => void } | null>(null);
	useEffect(() => {
		runActionRef.current = runAction;
		handlersRef.current = { mount: mountRefreshActions };
	});

	// The surface is keyed by plugin/page/dialog/params (see surface.tsx), so a
	// new identity remounts it and this runs exactly once per mount.
	useEffect(() => {
		handlersRef.current?.mount();
	}, []);

	return {
		scope: { form: formValues, data: dataValues, context },
		dataLoading,
		dataErrors,
		actionPending,
		setField,
		runAction,
	};
}
