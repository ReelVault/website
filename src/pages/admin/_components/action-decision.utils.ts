import type { ActionDecision } from "@reelvault/sdk";

/**
 * A server decision is authoritative: only an explicit `allowed: true` allows
 * the action. A missing decision is a denial, never a client-side permission guess.
 */
export function actionAllowed(decision: ActionDecision | undefined): boolean {
	return decision?.allowed === true;
}
