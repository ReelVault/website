import type { ActionDecision, ResourceActions } from "@reelvault/sdk";
import { ERROR_CODES } from "@reelvault/sdk/common/errors.constants";

import { translateByKey } from "./translate-error";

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
 * The server sends stable error codes, not human-readable messages. A refusal
 * always explains itself: a code the catalog does not know yet (the catalog
 * resolves codes by hand, so a new server code would otherwise render as the
 * raw code) falls back to the translated generic denial. Allowed or missing
 * decisions have no reason to show.
 */
export function actionReason(decision: ActionDecision | undefined): string | undefined {
	if (decision?.allowed !== false) return undefined;

	const translated = translateByKey(decision.code, decision.params);

	return translated === decision.code ? translateByKey(ERROR_CODES.permissionDenied) : translated;
}
