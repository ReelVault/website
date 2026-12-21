import type { ActionDecision, AdminUpdateEnvironment, AdminUpdateHistoryEntry, AdminUpdateStatus, AdminUpdateTarget } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { ArrowUpCircle, ChevronDown, ExternalLink, History, Info, Monitor, RefreshCw, Server, X } from "lucide-react";
import { lazy, type ReactNode, Suspense, useState } from "react";

import { useAdminInstallAll } from "@/client/hooks/use-admin-install-all";
import { UPDATE_JOB_STATE_LABELS, useAdminUpdate, useAdminUpdateHistory } from "@/client/hooks/use-admin-update";
import { AppErrorState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { SimplePagination } from "@/components/simple-pagination";
import { type Status, StatusBadge } from "@/components/status-badge";
import { StreamBlockDialog } from "@/components/stream-block-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { ActionReason } from "@/pages/admin/_components/action-decision";
import { actionAllowed } from "@/pages/admin/_components/action-decision.utils";
import { AdminPageHeader, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { actionReason } from "@/utils/action-utils";
import { contractStateOf } from "@/utils/contract-compatibility";
import { formatDateTime } from "@/utils/format-utils";
import { safeExternalHref } from "@/utils/safe-link";
import { translateCode } from "@/utils/translate-error";

import { type ContractAction, ContractNotice, ContractStateBadge } from "./components/contract-notice";
import { InstallAllPreviewDialog } from "./components/install-all-preview-dialog";
import { type PendingUpdatePreview, UpdatePreviewDialog } from "./components/update-preview-dialog";
import { UpdateStreamBlockDialog } from "./components/update-stream-block-dialog";
import { installLabelText } from "./install-label.utils";

/**
 * Release notes are the only markdown surface in the app, and they sit inside a
 * collapsed panel. Loaded on first expand, keeps react-markdown + remark (~39 KB
 * brotli) off the updates page.
 */
const MarkdownText = lazy(async () => {
	const mod = await import("@/components/markdown-text");

	return { default: mod.MarkdownText };
});

function VersionStateBadge({ status, target }: { status: AdminUpdateStatus; target: AdminUpdateTarget }) {
	const isServer = target === "server";
	if (status.job?.target === target) {
		return (
			<Badge variant="primary">
				<RefreshCw className="size-3 animate-spin" />
				{UPDATE_JOB_STATE_LABELS[status.job.state]?.() ?? status.job.state}
			</Badge>
		);
	}

	const updateAvailable = isServer ? status.serverUpdateAvailable : status.webUpdateAvailable;
	const latest = isServer ? status.serverLatest : status.webLatest;
	const lastErrorCode = isServer ? status.serverLastErrorCode : status.webLastErrorCode;
	const installedVersion = isServer ? status.serverVersion : status.webVersion;
	if (updateAvailable) {
		return (
			<Badge variant="warning">
				<ArrowUpCircle className="size-3" />
				{m.admin_updates_update_available({ version: latest?.version ?? "" })}
			</Badge>
		);
	}

	// Without release data "up to date" is a lie: the check may have failed.
	if (!latest) {
		return lastErrorCode ? (
			<Badge variant="destructive">
				<Info className="size-3" />
				{m.admin_updates_check_failed()}
			</Badge>
		) : (
			<Badge variant="outline">{m.admin_updates_version_unknown()}</Badge>
		);
	}

	// With no installed version to compare, "up to date" would contradict the tile, which shows the version as unknown.
	if (!installedVersion) return <Badge variant="outline">{m.admin_updates_version_unknown()}</Badge>;

	return <Badge variant="success">{m.admin_updates_up_to_date()}</Badge>;
}

function VersionCard({ icon, label, version, badge }: { icon: ReactNode; label: string; version: string | null; badge: ReactNode }) {
	return (
		<AdminSection contentClassName="flex items-center justify-between gap-4 p-5">
			<div className="flex min-w-0 items-center gap-3">
				<div className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">{icon}</div>
				<div className="min-w-0">
					<p className="text-muted-foreground text-xs font-medium">{label}</p>
					<p className="text-foreground truncate text-xl font-semibold tabular-nums">{version ?? m.admin_updates_version_unknown()}</p>
				</div>
			</div>
			{badge}
		</AdminSection>
	);
}

/** The refusal reasons of several controls, each reason shown once: install, cancel and rollback often refuse for the same reason. */
function distinctReasonDecisions(...decisions: Array<ActionDecision | undefined>): ActionDecision[] {
	const seen = new Set<string>();
	const shown: ActionDecision[] = [];
	for (const decision of decisions) {
		const reason = actionReason(decision);
		if (decision === undefined || reason === undefined || seen.has(reason)) continue;

		seen.add(reason);
		shown.push(decision);
	}

	return shown;
}

function isWebIncompatible(
	isServer: boolean,
	latest: { minServerVersion?: string | null } | null,
	requiresServerUpdate: boolean,
): latest is { minServerVersion?: string | null } {
	return !isServer && latest?.minServerVersion !== null && latest?.minServerVersion !== undefined && requiresServerUpdate;
}

function ReleaseNotesSection({ latest }: { latest: NonNullable<AdminUpdateStatus["serverLatest"]> }) {
	const releaseUrl = safeExternalHref(latest.url);

	return (
		<Collapsible>
			<div className="flex items-center justify-between gap-3">
				<CollapsibleTrigger className="flex min-w-0 items-center">
					<span className="text-foreground truncate text-sm font-medium group-hover:underline">
						{m.admin_updates_release_notes({ version: latest.version })}
					</span>
					<ChevronDown className="text-muted-foreground size-4 shrink-0 transition-transform duration-200 data-panel-open:rotate-180" />
				</CollapsibleTrigger>
				{releaseUrl ? (
					<a
						href={releaseUrl}
						target="_blank"
						rel="noreferrer"
						className="text-primary flex shrink-0 items-center gap-1 text-xs hover:underline"
					>
						<ExternalLink className="size-3.5" />
						{m.admin_updates_github_link()}
					</a>
				) : null}
			</div>
			<CollapsibleContent>
				<div className="border-border/60 mt-2 border-t pt-1">
					{latest.notes ? (
						<Suspense fallback={null}>
							<MarkdownText>{latest.notes}</MarkdownText>
						</Suspense>
					) : (
						<p className="text-muted-foreground text-xs">{m.admin_updates_no_release_notes()}</p>
					)}
				</div>
			</CollapsibleContent>
		</Collapsible>
	);
}

function RollbackButton({
	action,
	isPreviewingRollback,
	onPreview,
}: {
	action: ActionDecision | undefined;
	isPreviewingRollback: boolean;
	onPreview: () => void;
}) {
	return actionAllowed(action) ? (
		<Button type="button" variant="outline" disabled={isPreviewingRollback} title={actionReason(action)} onClick={onPreview}>
			<History className="size-4" />
			{m.admin_updates_rollback()}
		</Button>
	) : (
		<Button type="button" variant="outline" disabled title={actionReason(action)}>
			<History className="size-4" />
			{m.admin_updates_rollback()}
		</Button>
	);
}

/** The page's combined install, which the web UI's contract notice offers when both components have an update. */
interface InstallAllControls {
	/** Both components have an update, so the combined install updates both at once. */
	bothUpdatable: boolean;
	disabled: boolean;
	isPending: boolean;
	onStart: () => void;
}

/**
 * The web UI's contract notice. Its one action installs both components when both have an update, otherwise the web UI
 * alone through the page's preview.
 */
function WebContractNotice({
	status,
	installAll,
	isPreviewingInstall,
	isInstalling,
	onPreviewInstall,
}: {
	status: AdminUpdateStatus;
	installAll: InstallAllControls | undefined;
	isPreviewingInstall: boolean;
	isInstalling: boolean;
	onPreviewInstall: () => void;
}) {
	const action: ContractAction = installAll?.bothUpdatable
		? {
				label: m.admin_updates_install_all(),
				onClick: installAll.onStart,
				isPending: installAll.isPending,
				disabled: installAll.disabled,
				pendingLabel: m.admin_updates_preparing_preview(),
			}
		: {
				label: m.components_contract_update_web_ui(),
				onClick: onPreviewInstall,
				isPending: isPreviewingInstall,
				disabled: isInstalling || isPreviewingInstall || !actionAllowed(status.actions?.install),
				pendingLabel: m.admin_updates_preparing_preview(),
			};

	return <ContractNotice state={contractStateOf(status.contractCompatibility)} action={action} />;
}

/** One component's release and last error, read from the status fields that belong to it. */
function componentReleaseState(status: AdminUpdateStatus, target: AdminUpdateTarget) {
	if (target === "server") {
		return { latest: status.serverLatest, updateAvailable: status.serverUpdateAvailable, lastErrorCode: status.serverLastErrorCode };
	}

	return { latest: status.webLatest, updateAvailable: status.webUpdateAvailable, lastErrorCode: status.webLastErrorCode };
}

function ComponentSection({
	status,
	target,
	installAll,
}: {
	status: AdminUpdateStatus;
	target: AdminUpdateTarget;
	installAll?: InstallAllControls;
}) {
	const {
		cancel,
		confirmStreamBlock,
		dismissStreamBlock,
		install,
		isCancelling,
		isInstalling,
		isPreviewingInstall,
		isPreviewingRollback,
		isRollingBack,
		previewInstall,
		previewRollback,
		rollback,
		streamBlock,
	} = useAdminUpdate();
	const [pendingUpdate, setPendingUpdate] = useState<PendingUpdatePreview | null>(null);
	const isServer = target === "server";
	const { latest, updateAvailable, lastErrorCode } = componentReleaseState(status, target);
	const installAction = status.actions?.install;
	const rollbackAction = status.actions?.rollback;
	const cancelAction = status.actions?.cancel;

	// The web release may declare the oldest compatible server version — warn
	// instead of blocking: the admin decides with full information.
	const incompatible = isWebIncompatible(isServer, latest, status.webRequiresServerUpdate);
	const installLabel = installLabelText(
		updateAvailable,
		latest !== null,
		latest?.version,
		isServer ? status.serverVersion : status.webVersion,
	);

	const openPreview = async (action: "install" | "rollback") => {
		try {
			const preview = action === "install" ? await previewInstall(target) : await previewRollback(target);
			setPendingUpdate({ action, target, force: false, preview });
		} catch {
			// Toast is handled by the hook.
		}
	};

	const applyPendingPreview = async (confirmToken: string) => {
		const pending = pendingUpdate;
		if (!pending) return;

		if (pending.action === "install") {
			await install(pending.target, { force: pending.force, confirmToken });
		} else {
			await rollback(pending.target, { force: pending.force, confirmToken });
		}
		setPendingUpdate(null);
	};

	return (
		<AdminSection
			title={isServer ? m.admin_updates_server_section() : m.admin_updates_web_section()}
			description={isServer ? m.admin_updates_server_section_description() : m.admin_updates_web_section_description()}
		>
			<div className="flex flex-col gap-4 p-4">
				<UpdateStreamBlockDialog
					block={streamBlock}
					isPending={isInstalling || isRollingBack}
					onConfirm={confirmStreamBlock}
					onCancel={dismissStreamBlock}
				/>
				<UpdatePreviewDialog
					pending={pendingUpdate}
					status={status}
					onOpenChange={(open) => {
						if (!open) setPendingUpdate(null);
					}}
					onApply={applyPendingPreview}
				/>
				{!isServer && (
					<WebContractNotice
						status={status}
						installAll={installAll}
						isPreviewingInstall={isPreviewingInstall}
						isInstalling={isInstalling}
						onPreviewInstall={() => {
							detach(openPreview("install"));
						}}
					/>
				)}
				{incompatible && (
					<div className="border-warning/30 bg-warning/10 text-warning flex items-start gap-2 rounded-lg border p-3 text-sm">
						<Info className="mt-0.5 size-4 shrink-0" />
						<p>{m.admin_updates_web_requires_server({ version: latest.minServerVersion ?? "" })}</p>
					</div>
				)}

				<div className="grid gap-4 lg:grid-cols-2">
					<div className="flex min-w-0 flex-col gap-2">
						<div className="flex flex-wrap items-center gap-2.5">
							<AsyncButton
								type="button"
								onClick={() => {
									detach(openPreview("install"));
								}}
								isPending={isPreviewingInstall}
								pendingLabel={m.admin_updates_preparing_preview()}
								disabled={isInstalling || isPreviewingInstall || !actionAllowed(installAction)}
								title={actionReason(installAction)}
							>
								<ArrowUpCircle className="size-4" />
								{installLabel}
							</AsyncButton>

							{status.job?.target === target && (
								<Button
									type="button"
									variant="outline"
									disabled={isCancelling || !actionAllowed(cancelAction)}
									title={actionReason(cancelAction)}
									onClick={() => {
										detach(cancel(target));
									}}
								>
									<X className="size-4" />
									{m.admin_updates_cancel()}
								</Button>
							)}

							<RollbackButton
								action={rollbackAction}
								isPreviewingRollback={isPreviewingRollback}
								onPreview={() => {
									detach(openPreview("rollback"));
								}}
							/>
						</div>
						<div className="flex flex-wrap gap-x-3 gap-y-0.5">
							{distinctReasonDecisions(installAction, cancelAction, rollbackAction).map((decision) => (
								<ActionReason key={actionReason(decision)} decision={decision} />
							))}
						</div>
					</div>

					<div className="flex min-w-0 flex-col gap-4">
						{lastErrorCode && (
							<div className="border-destructive/30 bg-destructive/10 text-destructive flex items-start gap-2 rounded-lg border p-3 text-sm">
								<Info className="mt-0.5 size-4 shrink-0" />
								<div>
									<p className="font-medium">{m.admin_updates_check_failed()}</p>
									<p className="text-xs">{translateCode(lastErrorCode, m.update_install_failed())}</p>
								</div>
							</div>
						)}

						{latest && <ReleaseNotesSection latest={latest} />}
					</div>
				</div>
			</div>
		</AdminSection>
	);
}

function JobCard({ status }: { status: AdminUpdateStatus }) {
	const job = status.job;
	if (!job) return null;

	const targetLabel = job.target === "server" ? m.admin_updates_server_component() : m.admin_updates_web_component();

	return (
		<AdminSection className="border-primary/30 bg-primary/5" contentClassName="flex flex-col gap-2 p-5">
			<div className="flex items-center justify-between text-sm">
				<span className="flex items-center gap-2 font-medium">
					<RefreshCw className="text-primary size-4 animate-spin" />
					{m.admin_updates_job_state_label({ component: targetLabel, state: UPDATE_JOB_STATE_LABELS[job.state]?.() ?? job.state })}
					{job.message ? <span className="text-muted-foreground">{m.admin_updates_job_message({ message: job.message })}</span> : null}
				</span>
				<span className="text-muted-foreground tabular-nums">{m.common_percent_value({ value: job.progressPercent })}</span>
			</div>
			<Progress value={job.progressPercent} />
			{job.target === "server" && <p className="text-muted-foreground text-xs">{m.admin_updates_restart_notice()}</p>}
		</AdminSection>
	);
}

function environmentContainerLabel(container: AdminUpdateEnvironment["container"]): string {
	if (container === "podman") return m.admin_updates_environment_container_podman();
	if (container === "docker") return m.admin_updates_environment_container_docker();

	return m.admin_updates_environment_container_none();
}

function environmentSystemdLabel(systemd: AdminUpdateEnvironment["systemd"]): string {
	if (systemd === "user") return m.admin_updates_environment_systemd_user();
	if (systemd === "system") return m.admin_updates_environment_systemd_system();

	return m.admin_updates_environment_systemd_none();
}

function EnvironmentSection({ environment }: { environment: AdminUpdateEnvironment }) {
	return (
		<AdminSection title={m.admin_updates_environment_title()}>
			<dl className="grid gap-4 p-4 sm:grid-cols-3">
				<div>
					<dt className="text-muted-foreground text-xs">{m.admin_updates_environment_container()}</dt>
					<dd className="text-foreground text-sm font-medium">{environmentContainerLabel(environment.container)}</dd>
				</div>
				<div>
					<dt className="text-muted-foreground text-xs">{m.admin_updates_environment_rootless()}</dt>
					<dd className="text-foreground text-sm font-medium">{environment.rootless ? m.common_yes() : m.common_no()}</dd>
				</div>
				<div>
					<dt className="text-muted-foreground text-xs">{m.admin_updates_environment_systemd()}</dt>
					<dd className="text-foreground text-sm font-medium">{environmentSystemdLabel(environment.systemd)}</dd>
				</div>
			</dl>
		</AdminSection>
	);
}

// History stores dotted server error codes (e.g. `update.install_failed`) and,
// for runs interrupted by a restart, a plain sentence. Only codes translate.
const HISTORY_ERROR_CODE = /^[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+$/;

function historyErrorMessage(message: string): string {
	if (!HISTORY_ERROR_CODE.test(message)) return message;

	return translateCode(message, m.update_install_failed());
}

const HISTORY_STATUS: Record<AdminUpdateHistoryEntry["status"], { status: Status; label: () => string }> = {
	running: { status: "running", label: m.admin_updates_history_status_running },
	cancelled: { status: "cancelled", label: m.admin_updates_history_status_cancelled },
	failed: { status: "error", label: m.admin_updates_history_status_failed },
	succeeded: { status: "success", label: m.admin_updates_history_status_succeeded },
};

function HistoryStatusBadge({ status }: { status: AdminUpdateHistoryEntry["status"] }) {
	const entry = HISTORY_STATUS[status];

	return (
		<StatusBadge
			status={entry.status}
			label={entry.label()}
			icon={status === "running" ? <RefreshCw className="size-3 animate-spin" /> : undefined}
		/>
	);
}

/** The server adds the linked pre-update backup to history rows until the SDK contract types it. */
function historyBackupFileName(entry: AdminUpdateHistoryEntry): string | null {
	if (!("backupFileName" in entry) || typeof entry.backupFileName !== "string") return null;

	return entry.backupFileName === "" ? null : entry.backupFileName;
}

function HistoryRow({ entry }: { entry: AdminUpdateHistoryEntry }) {
	const actionLabel = entry.action === "install" ? m.admin_updates_history_action_install() : m.admin_updates_history_action_rollback();
	const targetLabel = entry.target === "server" ? m.admin_updates_server_component() : m.admin_updates_web_component();
	const backupFileName = historyBackupFileName(entry);

	return (
		<li className="flex flex-col gap-1.5 p-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<span className="text-foreground text-sm font-medium">
					{m.admin_updates_history_run({ action: actionLabel, component: targetLabel })}
				</span>
				<HistoryStatusBadge status={entry.status} />
			</div>
			<p className="text-muted-foreground text-xs tabular-nums">
				{m.admin_updates_history_versions({ from: entry.fromVersion ?? m.admin_updates_version_unknown(), to: entry.toVersion })}
				{" · "}
				{m.admin_updates_history_started({ date: formatDateTime(entry.startedAt) })}
			</p>
			{backupFileName ? (
				<p className="text-muted-foreground text-xs break-all">{m.admin_updates_history_backup({ file: backupFileName })}</p>
			) : null}
			{entry.errorMessage ? <p className="text-destructive text-xs">{historyErrorMessage(entry.errorMessage)}</p> : null}
		</li>
	);
}

function UpdateHistorySection() {
	const [page, setPage] = useState(1);
	const { data, isLoading, isFetching, error, refetch } = useAdminUpdateHistory(page);
	const entries = data?.data ?? [];

	let body: ReactNode;
	if (error && data === undefined) body = <AppErrorState error={error} onRetry={() => detach(refetch())} className="m-4" />;
	else if (!isLoading && entries.length === 0)
		body = <p className="text-muted-foreground p-4 text-sm">{m.admin_updates_history_empty()}</p>;
	else {
		body = (
			<ul className="divide-border divide-y">
				{entries.map((entry) => (
					<HistoryRow key={entry.id} entry={entry} />
				))}
			</ul>
		);
	}

	return (
		<AdminSection title={m.admin_updates_history_title()} contentClassName="p-0">
			{body}
			<div className="border-border border-t p-3">
				<SimplePagination
					variant="admin"
					currentPage={page}
					totalPages={data?.totalPages ?? 0}
					isLoading={isLoading || isFetching}
					onPageChange={setPage}
				/>
			</div>
		</AdminSection>
	);
}

export default function AdminUpdatesPage() {
	const { status, checkNow, isChecking, statusQuery } = useAdminUpdate();
	const installAll = useAdminInstallAll();

	const renderContent = () => {
		if (statusQuery.isLoading) {
			return (
				<div className="flex flex-col gap-4">
					<div className="grid gap-4 lg:grid-cols-2">
						<Skeleton className="h-24 w-full" />
						<Skeleton className="h-24 w-full" />
					</div>
					<Skeleton className="h-32 w-full" />
				</div>
			);
		}

		if (!status) {
			if (statusQuery.isError) {
				return (
					<AppErrorState
						title={m.admin_updates_status_unavailable()}
						error={statusQuery.error}
						onRetry={() => detach(statusQuery.refetch())}
					/>
				);
			}

			return <p className="text-muted-foreground text-sm">{m.admin_updates_status_unavailable()}</p>;
		}

		const bothUpdatable = status.serverUpdateAvailable && status.webUpdateAvailable;
		const installAllControls: InstallAllControls = {
			bothUpdatable,
			disabled: installAll.isInstalling || installAll.isPreviewing || !actionAllowed(status.actions?.install),
			isPending: installAll.isPreviewing,
			onStart: () => {
				installAll.preview();
			},
		};

		return (
			<div className="flex flex-col gap-6">
				<div className="grid gap-4 lg:grid-cols-2">
					<VersionCard
						icon={<Server className="size-5" />}
						label={m.admin_updates_server_version()}
						version={status.serverVersion}
						badge={<VersionStateBadge status={status} target="server" />}
					/>
					<VersionCard
						icon={<Monitor className="size-5" />}
						label={m.admin_updates_web_version()}
						version={status.webVersion}
						badge={<VersionStateBadge status={status} target="web" />}
					/>
				</div>

				<JobCard status={status} />

				<div className="flex flex-wrap items-center gap-2.5">
					<AsyncButton
						type="button"
						variant="outline"
						onClick={() => {
							detach(checkNow());
						}}
						isPending={isChecking}
						pendingLabel={m.admin_updates_checking()}
					>
						<RefreshCw className="size-4" />
						{m.admin_updates_check_now()}
					</AsyncButton>
					{installAllControls.bothUpdatable && (
						<AsyncButton
							type="button"
							onClick={installAllControls.onStart}
							isPending={installAllControls.isPending}
							pendingLabel={m.admin_updates_preparing_preview()}
							disabled={installAllControls.disabled}
							title={actionReason(status.actions?.install)}
						>
							<ArrowUpCircle className="size-4" />
							{m.admin_updates_install_all()}
						</AsyncButton>
					)}
					<ContractStateBadge state={contractStateOf(status.contractCompatibility)} />
					{status.lastCheckedAt ? (
						<span className="text-muted-foreground text-xs">
							{m.admin_updates_last_checked({ date: formatDateTime(status.lastCheckedAt) })}
						</span>
					) : null}
				</div>

				<ComponentSection status={status} target="server" />
				<ComponentSection status={status} target="web" installAll={installAllControls} />

				<EnvironmentSection environment={status.environment} />
				<UpdateHistorySection />

				{status.installType === "docker" && (
					<div className="border-border/60 bg-card/60 flex items-start gap-2 rounded-lg border p-3 text-sm">
						<Info className="text-muted-foreground mt-0.5 size-4 shrink-0" />
						<p className="text-muted-foreground">{m.admin_updates_docker_hint()}</p>
					</div>
				)}

				{status.installType === "dev" && (
					<div className="border-border/60 bg-card/60 flex items-start gap-2 rounded-lg border p-3 text-sm">
						<Info className="text-muted-foreground mt-0.5 size-4 shrink-0" />
						<p className="text-muted-foreground">{m.admin_updates_dev_hint()}</p>
					</div>
				)}

				{status.installType === "archive" && (
					<p className="text-muted-foreground text-xs">
						{m.admin_updates_flavor_label({
							flavor: status.flavor === "full" ? m.admin_updates_flavor_full() : m.admin_updates_flavor_default(),
						})}
						{" · "}
						<Link to="/admin/worker" className="hover:underline">
							{m.admin_updates_worker_schedule_link()}
						</Link>
					</p>
				)}
			</div>
		);
	};

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader title={m.admin_updates_page_title()} />
			{renderContent()}
			<InstallAllPreviewDialog
				pending={installAll.pending}
				onOpenChange={(open) => {
					if (!open) installAll.dismissPending();
				}}
				onApply={installAll.install}
			/>
			<StreamBlockDialog
				isOpen={installAll.streamBlock !== null}
				title={m.admin_updates_install_all_streams_title()}
				description={m.admin_updates_stream_block_description({ activeStreams: installAll.streamBlock ?? 0 })}
				confirmLabel={m.admin_updates_stream_block_install_confirm()}
				isPending={installAll.isPreviewing}
				onConfirm={installAll.confirmStreamBlock}
				onCancel={installAll.dismissStreamBlock}
			/>
		</div>
	);
}
