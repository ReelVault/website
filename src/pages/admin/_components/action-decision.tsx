import type { ActionDecision } from "@reelvault/sdk";
import { cn } from "cn";

import { actionReason } from "@/utils/action-utils";

/** Keeps a server reason visible next to the disabled control it explains. */
export function ActionReason({ decision }: { decision: ActionDecision | undefined }) {
	const reason = actionReason(decision);
	return reason ? <span className="text-muted-foreground text-xs">{reason}</span> : null;
}

/** One row of refusal reasons: several controls refused for the same cause explain it once. */
export function ActionReasons({ decisions, className }: { decisions: ReadonlyArray<ActionDecision | undefined>; className?: string }) {
	const reasons = [
		...new Set(decisions.map((decision) => actionReason(decision)).filter((reason): reason is string => reason !== undefined)),
	];
	if (reasons.length === 0) return null;

	return (
		<div className={cn("flex flex-wrap gap-x-3 gap-y-0.5", className)}>
			{reasons.map((reason) => (
				<span key={reason} className="text-muted-foreground text-xs">
					{reason}
				</span>
			))}
		</div>
	);
}
