import type { ActionDecision } from "@reelvault/sdk";
import { translateByKey } from "@/utils/translate-error";

/**
 * A server decision is authoritative: only an explicit `allowed: false` refuses
 * the action. A missing decision (an older server) leaves the control usable.
 */
export function actionAllowed(decision: ActionDecision | undefined): boolean {
	return decision?.allowed !== false;
}

/**
 * The translated reason for a refused action, or undefined when it is allowed.
 * A code the catalog does not know resolves to itself, so it falls back to the
 * translated generic denial instead of rendering the raw code.
 */
export function actionReason(decision: ActionDecision | undefined): string | undefined {
	if (decision?.allowed !== false) return undefined;

	const code = decision.reason ?? "permission.denied";
	const translated = translateByKey(code);

	return translated === code ? translateByKey("permission.denied") : translated;
}
