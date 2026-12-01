import { Link } from "@tanstack/react-router";
import { ArrowUpCircle, CheckCircle2, Info, Monitor, Server } from "lucide-react";
import { type ReactNode, useState } from "react";
import { UPDATE_JOB_STATE_LABELS, useAdminUpdate } from "@/client/hooks/use-admin-update";
import { AppErrorState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { Badge } from "@/components/ui/badge";
import { SkeletonList } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { type PendingUpdatePreview, UpdatePreviewDialog } from "@/pages/admin/updates/components/update-preview-dialog";
import { UpdateStreamBlockDialog } from "@/pages/admin/updates/components/update-stream-block-dialog";
import { m } from "@/paraglide/messages";

/**
 * Compact dashboard card: current server/UI versions and a prominent CTA when
 * a newer release is available. Server updates take priority; when only the
 * web UI has a new release, its install is one click away too.
 */
export function DashboardUpdateStatus() {
	const {
		confirmStreamBlock,
		dismissStreamBlock,
		install,
		isInstalling,
		isPreviewingInstall,
		isRollingBack,
		previewInstall,
		status,
		statusQuery,
		streamBlock,
	} = useAdminUpdate();
	const [pendingUpdate, setPendingUpdate] = useState<PendingUpdatePreview | null>(null);

	const serverUpdate = status?.serverUpdateAvailable && status.installType === "archive" ? status.serverLatest : undefined;
	const webUpdate =
		status?.webUpdateAvailable && !status.webRequiresServerUpdate && status.installType === "archive" ? status.webLatest : undefined;

	let content: ReactNode;
	if (statusQuery.isLoading) {
		content = <SkeletonList count={2} itemClassName="h-10" className="flex flex-col gap-3" />;
	} else if (statusQuery.isError || !status) {
		content = <AppErrorState error={statusQuery.error} onRetry={() => detach(statusQuery.refetch())} />;
	} else if (status.job) {
		content = (
			<div className="flex items-center gap-2 text-sm">
				<span className="bg-primary size-2 animate-pulse rounded-full" />
				<span className="text-foreground font-medium">
					{m.admin_updates_job_state_label({
						component: status.job.target === "server" ? m.admin_updates_server_component() : m.admin_updates_web_component(),
						state: UPDATE_JOB_STATE_LABELS[status.job.state]?.() ?? status.job.state,
					})}
				</span>
			</div>
		);
	} else if (serverUpdate || webUpdate) {
		const primary = serverUpdate ?? webUpdate;
		content = (
			<div className="flex flex-col gap-3">
				<div className="flex items-center gap-2 text-sm">
					<ArrowUpCircle className="text-warning size-4" />
					<span className="text-foreground font-medium">
						{m.admin_updates_update_available({ version: primary?.version ?? "" })}
						{serverUpdate && webUpdate ? m.admin_updates_both_available() : ""}
					</span>
				</div>
				{primary === serverUpdate ? (
					<AsyncButton
						type="button"
						size="sm"
						onClick={() =>
							detach(
								previewInstall("server").then((preview) =>
									setPendingUpdate({ action: "install", target: "server", force: false, preview }),
								),
							)
						}
						isPending={isInstalling || isPreviewingInstall}
						pendingLabel={m.admin_updates_installing()}
					>
						{m.admin_updates_install({ version: serverUpdate?.version ?? "" })}
					</AsyncButton>
				) : (
					<AsyncButton
						type="button"
						size="sm"
						onClick={() =>
							detach(previewInstall("web").then((preview) => setPendingUpdate({ action: "install", target: "web", force: false, preview })))
						}
						isPending={isInstalling || isPreviewingInstall}
						pendingLabel={m.admin_updates_installing()}
					>
						{m.admin_updates_install({ version: webUpdate?.version ?? "" })}
					</AsyncButton>
				)}
			</div>
		);
	} else if (!(status.serverLatest && status.webLatest)) {
		// Without both releases the card cannot claim the install is current.
		content = (
			<div className="flex items-center gap-2 text-sm">
				<Info className="text-destructive size-4" />
				<span className="text-muted-foreground">{m.admin_updates_check_failed()}</span>
			</div>
		);
	} else {
		content = (
			<div className="flex items-center gap-2 text-sm">
				<CheckCircle2 className="text-success size-4" />
				<span className="text-muted-foreground">{m.admin_updates_up_to_date()}</span>
			</div>
		);
	}

	async function applyPreview(confirmToken: string): Promise<void> {
		if (!pendingUpdate) return;
		await install(pendingUpdate.target, { confirmToken });
		setPendingUpdate(null);
	}

	return (
		<>
			{status && (
				<UpdatePreviewDialog
					pending={pendingUpdate}
					status={status}
					onOpenChange={(open) => {
						if (!open) setPendingUpdate(null);
					}}
					onApply={applyPreview}
				/>
			)}
			<AdminSection
				title={m.admin_updates_dashboard_title()}
				description={m.admin_updates_dashboard_description()}
				actions={
					<Link
						to="/admin/updates"
						className="text-muted-foreground hover:text-foreground inline-flex min-h-10 items-center text-xs hover:underline sm:min-h-0"
					>
						{m.admin_updates_details()}
					</Link>
				}
			>
				<div className="p-4">
					<UpdateStreamBlockDialog
						block={streamBlock}
						isPending={isInstalling || isRollingBack}
						onConfirm={confirmStreamBlock}
						onCancel={dismissStreamBlock}
					/>
					<div className="flex flex-col gap-2">
						{content}
						<div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-xs">
							<span className="flex items-center gap-1.5">
								<Server className="size-3.5" />
								{status?.serverVersion ?? "—"}
							</span>
							<span className="flex items-center gap-1.5">
								<Monitor className="size-3.5" />
								{status?.webVersion ?? "—"}
							</span>
							{serverUpdate && <Badge variant="warning">{m.admin_updates_new_version_short({ version: serverUpdate.version })}</Badge>}
							{webUpdate && <Badge variant="warning">{m.admin_updates_new_version_short({ version: webUpdate.version })}</Badge>}
						</div>
					</div>
				</div>
			</AdminSection>
		</>
	);
}
