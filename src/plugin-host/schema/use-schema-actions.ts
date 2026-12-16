import type {
	PluginLocalizedText,
	PluginSchemaAction,
	PluginSchemaFieldNode,
	PluginSchemaNode,
	PluginUiSchemaSurface,
} from "@reelvault/sdk/plugin";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { reelvault } from "@/client/client";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { safeInternalPath } from "@/utils/safe-link";
import { toast } from "@/utils/toast-facade";
import { lazyTranslateErrorIfCurrent } from "@/utils/translate-error-lazy";
import { isRecord } from "@/utils/type-guards";
import { usePluginDialogController } from "../plugin-dialog-context";
import { evaluateCondition, resolveLabel, resolveTemplate, type SchemaContext, type SchemaScope, toStringRecord } from "./binding";
import { childLists } from "./schema-defaults";
import type { RefreshSchemaSources } from "./use-schema-sources";

/** `dataErrors` key carrying the submit-validation message into the surface alert. */
export const SCHEMA_VALIDATION_ERROR_KEY = "validation";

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

export interface SchemaActions {
	actionPending: boolean;
	validationError: string | undefined;
	runAction: (action: PluginSchemaAction, scope: SchemaScope) => Promise<void> | void;
}

interface UseSchemaActionsArgs {
	pluginId: string;
	schema: PluginUiSchemaSurface;
	context: SchemaContext;
	formValues: Record<string, unknown>;
	onClose: (() => void) | undefined;
	refreshSources: RefreshSchemaSources;
}

export function useSchemaActions({ pluginId, schema, context, formValues, onClose, refreshSources }: UseSchemaActionsArgs): SchemaActions {
	const navigate = useNavigate();
	const { openDialog } = usePluginDialogController();

	/** Submit-validation message (`dataErrors.validation`); source load errors come from the queries. */
	const [validationError, setValidationError] = useState<string | undefined>();
	const [actionPending, setActionPending] = useState(false);
	// Synchronous mirror of actionPending: a second submit/call/delete in the
	// same tick (before the disabled state commits) must already be blocked.
	const activeActionRequestsRef = useRef(0);
	const isMountedRef = useRef(true);

	useEffect(() => {
		isMountedRef.current = true;

		return () => {
			isMountedRef.current = false;
		};
	}, []);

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
		await (async () => {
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
			}
		})().finally(() => {
			// Settle in a promise finally (React Compiler cannot lower a
			// try/finally statement) and only for the last in-flight request.
			activeActionRequestsRef.current -= 1;
			if (activeActionRequestsRef.current === 0) setActionPending(false);
		});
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

	// Data sources load through their queries; mount runs only the refresh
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

	return { actionPending, validationError, runAction };
}
