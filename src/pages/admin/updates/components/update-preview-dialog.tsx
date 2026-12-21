import type { AdminUpdateStatus, AdminUpdateTarget, MaintenancePreviewResponse } from "@reelvault/sdk";
import { Info } from "lucide-react";

import { type UpdatePlanFacts, updatePlanFacts } from "@/client/hooks/use-admin-maintenance";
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

interface PreviewFact {
	label: string;
	value: string;
}

function previewFactsFor(pending: PendingUpdatePreview, facts: UpdatePlanFacts, currentVersion: string | null | undefined): PreviewFact[] {
	const rollback = pending.action === "rollback";

	return [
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
		...(rollback && facts.backupFileName ? [{ label: m.admin_updates_preview_backup_file(), value: facts.backupFileName }] : []),
		...(rollback && facts.previousApiContractVersion
			? [{ label: m.admin_updates_preview_api_contract(), value: facts.previousApiContractVersion }]
			: []),
		...(rollback && facts.previousSchemaVersion
			? [{ label: m.admin_updates_preview_schema_version(), value: facts.previousSchemaVersion }]
			: []),
	];
}

function activeStreamWarningFor(pending: PendingUpdatePreview | null, facts: UpdatePlanFacts): string | null {
	if (pending && facts.activeStreams !== null && facts.activeStreams > 0) {
		return m.admin_updates_stream_block_description({ activeStreams: facts.activeStreams });
	}

	return null;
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
	const previewFacts: PreviewFact[] = pending ? previewFactsFor(pending, facts, currentVersion) : [];
	const activeStreamWarning = activeStreamWarningFor(pending, facts);
	const rollbackDatabaseWarning =
		pending?.action === "rollback" && pending.target === "server" ? m.admin_updates_rollback_database_warning() : null;
	const incompatiblePlugins = pending?.action === "rollback" ? facts.incompatiblePlugins : [];

	return (
		<ConfirmPreviewDialog
			open={pending !== null}
			onOpenChange={onOpenChange}
			title={pending?.action === "rollback" ? m.admin_updates_preview_rollback_title() : m.admin_updates_preview_install_title()}
			description={previewDescription(pending, isServer)}
			facts={previewFacts}
			notice={
				rollbackDatabaseWarning || activeStreamWarning || incompatiblePlugins.length > 0 ? (
					<div className="flex flex-col gap-1">
						{rollbackDatabaseWarning && (
							<p className="text-warning flex items-start gap-2 text-xs" role="status">
								<Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
								{rollbackDatabaseWarning}
							</p>
						)}
						{incompatiblePlugins.length > 0 && (
							<div className="text-warning flex flex-col gap-1 text-xs" role="alert">
								<p className="flex items-start gap-2">
									<Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
									{m.admin_updates_preview_incompatible_plugins()}
								</p>
								<ul className="list-disc pl-8">
									{incompatiblePlugins.map((plugin) => (
										<li key={plugin.id}>
											{m.admin_updates_preview_incompatible_plugin_item({
												plugin: plugin.id,
												version: plugin.minServerVersion,
											})}
										</li>
									))}
								</ul>
							</div>
						)}
						{activeStreamWarning && (
							<p className="text-warning flex items-center gap-2 text-xs" role="status">
								<Info className="size-3.5" aria-hidden="true" />
								{activeStreamWarning}
							</p>
						)}
					</div>
				) : null
			}
			confirmToken={pending?.preview.confirmToken}
			expiresAt={pending?.preview.expiresAt}
			applyLabel={pending?.action === "rollback" ? m.admin_updates_rollback() : m.admin_updates_install({ version: facts.version ?? "" })}
			onApply={onApply}
			requireTypedPhrase={false}
		/>
	);
}
