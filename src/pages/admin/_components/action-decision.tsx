import type { ActionDecision } from "@reelvault/sdk";
import { translateByKey } from "@/utils/translate-error";

/**
 * A server decision is authoritative: only an explicit `allowed: false` refuses
 * the action. A missing decision (an older server) leaves the control usable.
 */
export function actionAllowed(decision: ActionDecision | undefined): boolean {
	return decision?.allowed !== false;
}

/** The translated reason for a refused action, or undefined when it is allowed. */
export function actionReason(decision: ActionDecision | undefined): string | undefined {
	if (decision?.allowed !== false) return undefined;

	return translateByKey(decision.reason ?? "permission.denied");
}

/** Keeps a server reason visible next to the disabled control it explains. */
export function ActionReason({ decision }: { decision: ActionDecision | undefined }) {
	const reason = actionReason(decision);
	return reason ? <span className="text-muted-foreground text-xs">{reason}</span> : null;
}
