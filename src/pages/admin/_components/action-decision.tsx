import type { ActionDecision } from "@reelvault/sdk";
import { actionReason } from "./action-decision.utils";

/** Keeps a server reason visible next to the disabled control it explains. */
export function ActionReason({ decision }: { decision: ActionDecision | undefined }) {
	const reason = actionReason(decision);
	return reason ? <span className="text-muted-foreground text-xs">{reason}</span> : null;
}
