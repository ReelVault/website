import type { ActionDecision, AdminDownloadJob } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { Download, HardDrive, RefreshCw, Settings, Trash2 } from "lucide-react";
import { useState } from "react";

import { useAdminDeleteDownloadJob, useAdminDownloadJobs } from "@/client/hooks/use-downloads";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { SimplePagination } from "@/components/simple-pagination";
import { type Status, StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { detach } from "@/lib/detach";
import { ActionReason } from "@/pages/admin/_components/action-decision";
import { actionAllowed } from "@/pages/admin/_components/action-decision.utils";
import { AdminPageHeader, AdminSection, AdminStatCard } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { actionReason } from "@/utils/action-utils";
import { formatFileSize } from "@/utils/file-utils";
import { formatDateTime } from "@/utils/format-utils";
import { toast } from "@/utils/toast-facade";
import { translateCode } from "@/utils/translate-error";

type StatusFilter = "all" | "pending" | "processing" | "completed" | "failed" | "cancelled";

const STATUS_FILTERS: readonly StatusFilter[] = ["all", "pending", "processing", "completed", "failed", "cancelled"];

const DOWNLOAD_STATUS_LABELS: Record<string, () => string> = {
	pending: () => m.admin_downloads_status_pending(),
	processing: () => m.admin_downloads_status_processing(),
	completed: () => m.admin_downloads_status_completed(),
	failed: () => m.admin_downloads_status_failed(),
	cancelled: () => m.admin_downloads_status_cancelled(),
};

const downloadStatusLabel = (status: string) => DOWNLOAD_STATUS_LABELS[status]?.() ?? status;
const DOWNLOAD_STATUS_BADGES: Record<AdminDownloadJob["status"], Status> = {
	pending: "pending",
	processing: "running",
	completed: "completed",
	failed: "error",
	cancelled: "cancelled",
};
const NO_COUNTS = { pending: 0, processing: 0, completed: 0, failed: 0, cancelled: 0 };

/** The actions that would normally apply to this job's state, plus delete; their reasons explain why they are not offered. */
function jobActionDecisions(job: AdminDownloadJob): Array<{ name: string; decision: ActionDecision | undefined }> {
	const decisions: Array<{ name: string; decision: ActionDecision | undefined }> = [{ name: "delete", decision: job.actions?.delete }];
	if (job.status === "failed" || job.status === "cancelled") {
		decisions.unshift({ name: "refresh", decision: job.actions?.refresh });
	} else if (job.status === "pending" || job.status === "processing") {
		decisions.unshift({ name: "cancel", decision: job.actions?.cancel });
	}

	return decisions;
}

export default function AdminDownloadsPage() {
	const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
	const [page, setPage] = useState(1);
	const pageQuery = useAdminDownloadJobs({ page, status: statusFilter === "all" ? undefined : statusFilter });
	const { data, isLoading, isFetching, isError, error, refetch } = pageQuery;
	const deleteMutation = useAdminDeleteDownloadJob();
	const downloads = data?.data ?? [];
	// The counters come from the server, so they cover every job rather than the page on screen.
	const counts = data?.counts ?? NO_COUNTS;
	const activeCount = counts.pending + counts.processing;
	const totalCount = counts.pending + counts.processing + counts.completed + counts.failed + counts.cancelled;

	const handleStatusChange = (next: StatusFilter) => {
		setStatusFilter(next);
		setPage(1);
	};

	const handleDelete = async (jobId: string) => {
		// The hook reports a failure itself.
		await deleteMutation.mutateAsync(jobId).then(
			() => toast.success(m.admin_downloads_job_deleted()),
			() => null,
		);
	};

	// The header paints above the loading/error states below it.
	const header = (
		<AdminPageHeader
			title={m.admin_downloads_heading()}
			actions={
				<div className="flex flex-wrap items-center gap-2">
					<Button variant="outline" size="sm" nativeButton={false} render={<Link to="/admin/settings" />}>
						<Settings className="size-3.5" />
						{m.admin_downloads_settings()}
					</Button>
					<Button
						variant="outline"
						size="sm"
						onClick={() => {
							detach(refetch());
						}}
					>
						<RefreshCw className="size-3.5" />
						{m.common_refresh()}
					</Button>
				</div>
			}
		/>
	);

	if (isLoading) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<AppLoadingState label={m.admin_downloads_loading()} className="min-h-96" />
			</div>
		);
	}

	if (isError && data === undefined) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<AppErrorState
					title={m.admin_downloads_loading_error()}
					description={m.admin_downloads_failed_to_fetch_list()}
					error={error}
					onRetry={() => {
						detach(refetch());
					}}
				/>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			{header}

			<div className="grid gap-3 sm:grid-cols-3">
				<AdminStatCard
					label={m.admin_downloads_active_jobs()}
					value={activeCount}
					icon={Download}
					description={m.admin_downloads_processing_hint()}
				/>
				<AdminStatCard
					label={m.admin_downloads_finished_files()}
					value={counts.completed}
					icon={HardDrive}
					tone="success"
					description={m.admin_downloads_processed_files()}
				/>
				<AdminStatCard
					label={m.admin_downloads_total_jobs()}
					value={totalCount}
					icon={Download}
					tone="muted"
					description={m.admin_downloads_all_user_jobs()}
				/>
			</div>

			<AdminSection title={m.admin_downloads_job_queue()}>
				<ToggleGroup
					multiple={false}
					value={[statusFilter]}
					aria-label={m.user_downloads_filter_status()}
					onValueChange={(value) => {
						const next = STATUS_FILTERS.find((candidate) => candidate === value[0]);
						if (next) handleStatusChange(next);
					}}
					variant="outline"
					size="sm"
					className="mb-3 flex-wrap"
				>
					{STATUS_FILTERS.map((option) => (
						<ToggleGroupItem key={option} value={option} size="sm">
							{option === "all" ? m.common_all() : downloadStatusLabel(option)}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
				{downloads.length === 0 ? (
					<AppEmptyState title={m.admin_downloads_no_jobs()} description={m.admin_downloads_empty()} />
				) : (
					<div className="divide-border/40 border-border/60 bg-card/40 divide-y rounded-xl border">
						{downloads.map((job) => {
							return (
								<div key={job.id} className="flex items-center justify-between p-4">
									<div className="flex flex-col gap-1">
										<div className="flex flex-wrap items-center gap-2">
											<span className="text-sm font-medium">{job.fileName ?? job.id}</span>
											<StatusBadge status={DOWNLOAD_STATUS_BADGES[job.status]} label={downloadStatusLabel(job.status)} />
											<Badge variant="outline">{job.quality}</Badge>
											<span className="text-muted-foreground font-mono text-xs">
												{m.admin_downloads_profile_label({ id: job.profileId })}
											</span>
										</div>
										<div className="text-muted-foreground flex items-center gap-3 text-xs">
											{job.sizeBytes != null && job.sizeBytes > 0 && (
												<span>
													{m.common_size_label()} {formatFileSize(job.sizeBytes)}
												</span>
											)}
											<span>{m.admin_downloads_progress({ progressPercent: job.progressPercent })}</span>
											<span>
												{m.common_created_label()} {formatDateTime(job.createdAt)}
											</span>
										</div>
										{job.errorCode && <p className="text-destructive text-xs">{translateCode(job.errorCode, m.download_failed())}</p>}
										<div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
											{jobActionDecisions(job).map(({ name, decision }) => (
												<ActionReason key={name} decision={decision} />
											))}
										</div>
									</div>
									<ConfirmAction
										trigger={
											<Button
												tone="muted"
												variant="ghost"
												size="icon-sm"
												disabled={!actionAllowed(job.actions?.delete)}
												title={actionReason(job.actions?.delete)}
												aria-label={m.admin_downloads_delete_job_named({ fileName: job.fileName ?? job.id })}
											>
												<Trash2 className="size-4" />
											</Button>
										}
										title={m.admin_downloads_delete_job_confirm()}
										description={m.admin_downloads_file_removal_notice()}
										confirmLabel={m.admin_downloads_delete_job()}
										onConfirm={() => {
											detach(handleDelete(job.id));
										}}
									/>
								</div>
							);
						})}
					</div>
				)}
				<SimplePagination
					variant="admin"
					currentPage={page}
					totalPages={data?.totalPages ?? 1}
					isLoading={isFetching}
					onPageChange={setPage}
				/>
			</AdminSection>
		</div>
	);
}
