import { Info } from "lucide-react";

import { AsyncButton } from "@/components/async-button";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";
import type { ContractState } from "@/utils/contract-compatibility";

const STATE_LABELS: Record<ContractState, () => string> = {
	compatible: m.admin_updates_contract_compatible,
	web_older: m.admin_updates_contract_web_older,
	web_newer: m.admin_updates_contract_web_newer,
	updating: m.admin_updates_contract_updating,
};

const STATE_VARIANTS: Record<ContractState, BadgeVariant> = {
	compatible: "success",
	web_older: "destructive",
	web_newer: "warning",
	updating: "primary",
};

/** Compact state of the running server against the installed web UI; nothing is shown when the server reports none. */
export function ContractStateBadge({ state }: { state: ContractState | null }) {
	if (state === null) return null;

	return <Badge variant={STATE_VARIANTS[state]}>{STATE_LABELS[state]()}</Badge>;
}

export interface ContractAction {
	label: string;
	onClick: () => void;
	isPending: boolean;
	disabled: boolean;
	pendingLabel: string;
}

/**
 * The notice for a contract state. An older web UI blocks the page until the one action runs; a newer web UI is a
 * warning that the UI still works. Every other state shows nothing.
 */
export function ContractNotice({ state, action }: { state: ContractState | null; action: ContractAction }) {
	if (state === "web_older") {
		return (
			<div
				role="alert"
				className="border-destructive/30 bg-destructive/10 text-destructive flex flex-col items-start gap-2 rounded-lg border p-3 text-sm"
			>
				<p className="font-medium">{m.admin_updates_contract_mismatch_title()}</p>
				<p className="text-xs">{m.admin_updates_contract_mismatch_description()}</p>
				<AsyncButton
					type="button"
					size="sm"
					onClick={action.onClick}
					isPending={action.isPending}
					pendingLabel={action.pendingLabel}
					disabled={action.disabled}
				>
					{action.label}
				</AsyncButton>
			</div>
		);
	}

	if (state === "web_newer") {
		return (
			<div className="border-warning/30 bg-warning/10 text-warning flex items-start gap-2 rounded-lg border p-3 text-sm">
				<Info className="mt-0.5 size-4 shrink-0" />
				<p>{m.admin_updates_contract_web_newer_notice()}</p>
			</div>
		);
	}

	return null;
}
