import { Info } from "lucide-react";

import type { PendingInstallAll } from "@/client/hooks/use-admin-install-all";
import { ConfirmPreviewDialog } from "@/pages/admin/settings/components/confirm-preview-dialog";
import { m } from "@/paraglide/messages";
import { formatNumber } from "@/utils/format-utils";

interface InstallAllPreviewDialogProps {
	pending: PendingInstallAll | null;
	onOpenChange: (open: boolean) => void;
	onApply: (confirmToken: string) => Promise<unknown>;
}

function versionChange(from: string | null, to: string): string {
	return m.admin_updates_install_all_versions({ from: from ?? m.admin_updates_version_unknown(), to });
}

/** The facts of the combined plan, as the server validated them. The preview only exists when the disk check passed. */
function installAllFacts(pending: PendingInstallAll) {
	const { components, apiContractVersion, activeStreams } = pending.preview.plan;

	return [
		{ label: m.admin_updates_server_component(), value: versionChange(components.server.fromVersion, components.server.toVersion) },
		{ label: m.admin_updates_web_component(), value: versionChange(components.web.fromVersion, components.web.toVersion) },
		{ label: m.admin_updates_install_all_contract(), value: apiContractVersion },
		{ label: m.admin_updates_install_all_disk(), value: m.admin_updates_install_all_disk_ok() },
		{ label: m.admin_updates_preview_active_streams(), value: formatNumber(activeStreams) },
		{ label: m.admin_updates_preview_force(), value: pending.force ? m.common_yes() : m.common_no() },
	];
}

/** Confirms a combined install: both components, one confirmation, one token. */
export function InstallAllPreviewDialog({ pending, onOpenChange, onApply }: InstallAllPreviewDialogProps) {
	const activeStreams = pending?.preview.plan.activeStreams ?? 0;

	return (
		<ConfirmPreviewDialog
			open={pending !== null}
			onOpenChange={onOpenChange}
			title={m.admin_updates_install_all_title()}
			description={m.admin_updates_install_all_description()}
			facts={pending ? installAllFacts(pending) : []}
			notice={
				activeStreams > 0 ? (
					<p className="text-warning flex items-center gap-2 text-xs" role="status">
						<Info className="size-3.5" aria-hidden="true" />
						{m.admin_updates_stream_block_description({ activeStreams })}
					</p>
				) : null
			}
			confirmToken={pending?.preview.confirmToken}
			expiresAt={pending?.preview.expiresAt}
			applyLabel={m.admin_updates_install_all_apply()}
			onApply={onApply}
			requireTypedPhrase={false}
		/>
	);
}
