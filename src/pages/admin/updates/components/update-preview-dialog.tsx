import type { AdminUpdateStatus, AdminUpdateTarget, MaintenancePreviewResponse } from "@reelvault/sdk";
import { Info } from "lucide-react";
import { updatePlanFacts } from "@/client/hooks/use-admin-maintenance";
import { ConfirmPreviewDialog } from "@/pages/admin/settings/components/confirm-preview-dialog";
import { m } from "@/paraglide/messages";
import { formatNumber } from "@/utils/format-utils";

export interface PendingUpdatePreview {
	action: "install" | "rollback";
	target: AdminUpdateTarget;
	force: boolean;
	preview: MaintenancePreviewResponse;
}

function previewDescription(pending: PendingUpdatePreview | null, isServer: boolean): string {
	if (pending?.action !== "rollback") return m.admin_updates_preview_description();
	if (isServer) return m.admin_updates_rollback_confirm_description();

	return m.admin_updates_web_rollback_confirm_description();
}

export function UpdatePreviewDialog({
	pending,
	status,
	onOpenChange,
	onApply,
}: {
	pending: PendingUpdatePreview | null;
	status: AdminUpdateStatus;
	onOpenChange: (open: boolean) => void;
	onApply: (confirmToken: string) => Promise<unknown>;
}) {
	const facts = updatePlanFacts(pending?.preview.plan);
	const isServer = pending?.target === "server";
	const currentVersion = isServer ? status.serverVersion : status.webVersion;
	const previewFacts: Array<{ label: string; value: string }> = pending
		? [
				{
					label: m.admin_updates_preview_component(),
					value: pending.target === "server" ? m.admin_updates_server_component() : m.admin_updates_web_component(),
				},
				{ label: m.admin_updates_preview_version(), value: facts.version ?? m.admin_updates_version_unknown() },
				{ label: m.admin_updates_preview_from_version(), value: facts.fromVersion ?? currentVersion ?? m.admin_updates_version_unknown() },
				{ label: m.admin_updates_preview_force(), value: pending.force ? m.common_yes() : m.common_no() },
				...(facts.checksum ? [{ label: m.admin_updates_preview_checksum(), value: facts.checksum }] : []),
				...(facts.activeStreams === null
					? []
					: [{ label: m.admin_updates_preview_active_streams(), value: formatNumber(facts.activeStreams) }]),
			]
		: [];
	const activeStreamWarning =
		pending && facts.activeStreams !== null && facts.activeStreams > 0
			? m.admin_updates_stream_block_description({ activeStreams: facts.activeStreams })
			: null;

	return (
		<ConfirmPreviewDialog
			open={pending !== null}
			onOpenChange={onOpenChange}
			title={pending?.action === "rollback" ? m.admin_updates_preview_rollback_title() : m.admin_updates_preview_install_title()}
			description={previewDescription(pending, isServer)}
			facts={previewFacts}
			notice={
				activeStreamWarning ? (
					<p className="text-warning flex items-center gap-2 text-xs" role="status">
						<Info className="size-3.5" aria-hidden="true" />
						{activeStreamWarning}
					</p>
				) : null
			}
			confirmToken={pending?.preview.confirmToken}
			expiresAt={pending?.preview.expiresAt}
			applyLabel={pending?.action === "rollback" ? m.admin_updates_rollback() : m.admin_updates_install({ version: facts.version ?? "" })}
			onApply={onApply}
		/>
	);
}
