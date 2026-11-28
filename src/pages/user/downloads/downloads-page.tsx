import { RefreshCw } from "lucide-react";
import { useDeleteDownload, useRetryDownload, useUserDownloadQuota, useUserDownloads } from "@/client/hooks/use-downloads";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";
import { toast } from "@/utils/toast-facade";
import { UserPageHeader, UserSectionTitle } from "../components/user-ui";
import { ActiveDownloadCard } from "./components/active-download-card";
import { CompletedDownloadCard } from "./components/completed-download-card";
import { FailedDownloadCard } from "./components/failed-download-card";

export default function DownloadsPage() {
	// Not in the user sidebar (reached from the navbar indicator), so the layout cannot name it.
	usePageTitle(m.user_downloads_heading());
	const { data: downloads = [], isLoading, isError, error, refetch } = useUserDownloads();
	const deleteMutation = useDeleteDownload();
	const retryMutation = useRetryDownload();
	const { data: quota } = useUserDownloadQuota();

	const handleDelete = async (jobId: string) => {
		// The delete hook reports a failure itself.
		await deleteMutation.mutateAsync(jobId).then(
			() => toast.success(m.user_file_deleted_from_server()),
			() => null,
		);
	};

	const handleRetry = async (jobId: string) => {
		try {
			await retryMutation.mutateAsync(jobId);
		} catch {
			// Toast is handled by hook
		}
	};

	const activeDownloads: typeof downloads = [];
	const completedDownloads: typeof downloads = [];
	const failedDownloads: typeof downloads = [];
	for (const d of downloads) {
		if (d.status === "completed") {
			completedDownloads.push(d);
		} else if (d.status === "pending" || d.status === "processing") {
			activeDownloads.push(d);
		} else {
			// The union is exhausted: failed and cancelled are the remaining statuses.
			failedDownloads.push(d);
		}
	}

	const renderDownloadLists = () => {
		if (isLoading) {
			return (
				<div className="flex flex-col gap-4" role="status" aria-busy="true" aria-label={m.components_states_loading()}>
					{["one", "two", "three"].map((key) => (
						<Skeleton key={key} className="h-28" />
					))}
				</div>
			);
		}

		if (isError) {
			return <AppErrorState title={m.user_download_list_fetch_failed()} error={error} onRetry={() => detach(refetch())} />;
		}

		if (downloads.length === 0) {
			return <AppEmptyState title={m.user_no_prepared_files()} description={m.user_no_downloads_yet()} />;
		}

		return (
			<div className="flex flex-col gap-8">
				{activeDownloads.length > 0 && (
					<section>
						<UserSectionTitle title={m.user_downloads_in_preparation()} description={m.user_files_being_processed()} />
						<div className="flex flex-col gap-3">
							{activeDownloads.map((job) => (
								<ActiveDownloadCard key={job.id} job={job} onDelete={(jobId) => detach(handleDelete(jobId))} />
							))}
						</div>
					</section>
				)}

				{completedDownloads.length > 0 && (
					<section>
						<UserSectionTitle title={m.user_downloads_ready_title()} description={m.user_downloads_ready_desc()} />
						<div className="flex flex-col gap-3">
							{completedDownloads.map((job) => (
								<CompletedDownloadCard key={job.id} job={job} onDelete={(jobId) => detach(handleDelete(jobId))} />
							))}
						</div>
					</section>
				)}

				{failedDownloads.length > 0 && (
					<section>
						<UserSectionTitle title={m.user_history_error()} description={m.user_finished_errored_jobs()} />
						<div className="flex flex-col gap-3">
							{failedDownloads.map((job) => (
								<FailedDownloadCard
									key={job.id}
									job={job}
									onDelete={(jobId) => detach(handleDelete(jobId))}
									onRetry={(jobId) => detach(handleRetry(jobId))}
									isRetrying={retryMutation.isPending}
								/>
							))}
						</div>
					</section>
				)}
			</div>
		);
	};

	return (
		<div className="flex flex-col gap-10 pb-10">
			<UserPageHeader
				eyebrow={m.user_downloads_offline_eyebrow()}
				title={m.user_downloads_heading()}
				description={m.user_browse_downloads_description()}
				action={
					<Button
						variant="outline"
						size="sm"
						onClick={() => {
							detach(refetch());
						}}
						className="min-h-11"
					>
						<RefreshCw className="size-4" aria-hidden="true" />
						{m.common_refresh()}
					</Button>
				}
			/>

			{quota && (
				<p className="text-muted-foreground -mt-6 text-xs">
					{quota.maxBytes > 0
						? m.user_download_quota({ used: formatFileSize(quota.usedBytes), limit: formatFileSize(quota.maxBytes) })
						: m.user_download_quota_unlimited({ used: formatFileSize(quota.usedBytes) })}
				</p>
			)}

			{renderDownloadLists()}
		</div>
	);
}
