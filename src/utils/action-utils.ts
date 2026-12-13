import type { ActionDecision, ResourceActions } from "@reelvault/sdk";
import { translateCoreKey } from "./translate-core";

/** The actions the details and file views can render from server-owned policy. */
export type DetailsActionName = "play" | "download" | "edit" | "delete" | "refresh" | "identify" | "manage";

/** A missing action is not offered; never substitute a client-side permission guess. */
export function actionDecision(actions: ResourceActions | undefined, action: DetailsActionName): ActionDecision | undefined {
	return actions?.[action];
}

export function isActionAllowed(actions: ResourceActions | undefined, action: DetailsActionName): boolean {
	return actions?.[action]?.allowed === true;
}

/**
 * The server sends stable reason codes, not human-readable messages. A refusal
 * always explains itself: a missing reason, or a code the core catalog does
 * not know yet (the catalog resolves codes by hand, so a new server reason
 * would otherwise render as the raw code), falls back to the translated
 * generic denial. Allowed or missing decisions have no reason to show.
 */
export function actionReason(decision: ActionDecision | undefined): string | undefined {
	if (decision?.allowed !== false) return undefined;

	const translated = decision.reason === undefined ? undefined : translateCoreKey(decision.reason);

	return translated === undefined || translated === decision.reason ? translateCoreKey("permission_denied") : translated;
}
