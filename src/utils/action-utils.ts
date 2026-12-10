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

/** The server sends stable reason codes, not human-readable messages. */
export function actionReason(decision: ActionDecision | undefined): string | undefined {
	return decision?.reason === undefined ? undefined : translateCoreKey(decision.reason);
}
