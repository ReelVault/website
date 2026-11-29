import { RefreshCw } from "lucide-react";
import { useState } from "react";
import type { DownloadsListParams, PinnedDownloadJob } from "@/client/downloads-api";
import {
	useDeleteDownload,
	useDownloadBatchAction,
	useRetryDownload,
	useSetDownloadPinned,
	useUserDownloadQuota,
	useUserDownloads,
} from "@/client/hooks/use-downloads";
import { useMetadataCards } from "@/client/hooks/use-metadata-queries";
import type { DownloadBatchAction } from "@/client/utils/download-batch";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { readDownloadWifiOnly, saveDownloadWifiOnly } from "@/utils/download-wifi-preference";
import { formatFileSize } from "@/utils/file-utils";
import { toast } from "@/utils/toast-facade";
import { UserPageHeader, UserSectionTitle } from "../components/user-ui";
import { ActiveDownloadCard } from "./components/active-download-card";
import { AutoDeletePreviewSection } from "./components/auto-delete-preview";
import { CompletedDownloadCard } from "./components/completed-download-card";
import { DownloadsManagerControls } from "./components/downloads-manager-controls";
import { DownloadsSmartPanel } from "./components/downloads-smart-panel";
import { FailedDownloadCard } from "./components/failed-download-card";
import { canRunDownloadAction } from "./download-actions";
import { groupDownloadsBySeries } from "./download-grouping";

const PAGE_LIMIT = 25;

function renderDownloadCard(
	job: PinnedDownloadJob,
	handlers: {
		onDelete: (jobId: string) => void;
		onRetry: (jobId: string) => void;
		onTogglePin: (jobId: string, pinned: boolean) => void;
		isRetrying: boolean;
		isPinning: boolean;
	},
) {
	if (job.status === "completed")
		return (
			<CompletedDownloadCard job={job} onDelete={handlers.onDelete} onTogglePin={handlers.onTogglePin} isPinning={handlers.isPinning} />
		);
	if (job.status === "pending" || job.status === "processing") return <ActiveDownloadCard job={job} onDelete={handlers.onDelete} />;

	return <FailedDownloadCard job={job} onDelete={handlers.onDelete} onRetry={handlers.onRetry} isRetrying={handlers.isRetrying} />;
}

export default function DownloadsPage() {
	// Not in the user sidebar (reached from the navbar indicator), so the layout cannot name it.
	usePageTitle(m.user_downloads_heading());

	const [params, setParams] = useState<DownloadsListParams>({
		page: 1,
		limit: PAGE_LIMIT,
		sortBy: "createdAt",
		sortOrder: "desc",
	});
	const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());
	const [wifiOnly, setWifiOnly] = useState(readDownloadWifiOnly);

	const { data: downloads = [], isLoading, isError, error, refetch } = useUserDownloads(params);
	const deleteMutation = useDeleteDownload();
	const retryMutation = useRetryDownload();
	const pinMutation = useSetDownloadPinned();
	const batchMutation = useDownloadBatchAction();
	const { data: quota } = useUserDownloadQuota();

	const groups = groupDownloadsBySeries(downloads);
	const metadataIds = groups.flatMap((group) => (group.metadataId ? [group.metadataId] : []));
	const { data: titles = [] } = useMetadataCards(metadataIds);
	const titleById = new Map(titles.map((title) => [title.id, title.title]));
	const series = groups.flatMap((group) =>
		group.metadataId ? [{ id: group.metadataId, title: titleById.get(group.metadataId) ?? group.metadataId }] : [],
	);

	const selectedJobs = downloads.filter((job) => selectedIds.has(job.id));
	const allOnPageSelected = downloads.length > 0 && downloads.every((job) => selectedIds.has(job.id));

	const toggleJob = (jobId: string) => {
		setSelectedIds((previous) => {
			const next = new Set(previous);
			if (next.has(jobId)) next.delete(jobId);
			else next.add(jobId);

			return next;
		});
	};

	const toggleAllOnPage = () => {
		setSelectedIds((previous) => {
			const allSelected = downloads.length > 0 && downloads.every((job) => previous.has(job.id));

			return allSelected ? new Set<string>() : new Set(downloads.map((job) => job.id));
		});
	};

	const handleBulkAction = async (action: DownloadBatchAction) => {
		const jobIds = selectedJobs.filter((job) => canRunDownloadAction(job, action)).map((job) => job.id);
		if (jobIds.length === 0) return;

		try {
			await batchMutation.mutateAsync({ jobIds, action });
			setSelectedIds(new Set());
		} catch {
			// Toast is handled by the hook.
		}
	};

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

	const handleTogglePin = async (jobId: string, pinned: boolean) => {
		try {
			await pinMutation.mutateAsync({ jobId, pinned });
		} catch {
			// Toast is handled by the hook.
		}
	};

	const handleWifiOnlyChange = (enabled: boolean) => {
		saveDownloadWifiOnly(enabled);
		setWifiOnly(enabled);
	};

	const changeParams = (patch: Partial<DownloadsListParams>) => {
		setParams((previous) => ({ ...previous, ...patch }));
	};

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
				{groups.map((group) => (
					<section key={group.metadataId ?? "no-series"}>
						<UserSectionTitle
							title={group.metadataId ? (titleById.get(group.metadataId) ?? group.metadataId) : m.user_downloads_no_series()}
							description={m.user_downloads_series_group_count({ count: group.jobs.length })}
						/>
						<div className="flex flex-col gap-3">
							{group.jobs.map((job) => (
								<div key={job.id} className="flex items-start gap-2.5">
									<input
										type="checkbox"
										className="accent-primary mt-5 size-4 shrink-0"
										checked={selectedIds.has(job.id)}
										aria-label={m.user_downloads_select_job({ name: job.fileName ?? job.id })}
										onChange={() => toggleJob(job.id)}
									/>
									<div className="min-w-0 flex-1">
										{renderDownloadCard(job, {
											onDelete: (jobId) => detach(handleDelete(jobId)),
											onRetry: (jobId) => detach(handleRetry(jobId)),
											onTogglePin: (jobId, pinned) => detach(handleTogglePin(jobId, pinned)),
											isRetrying: retryMutation.isPending,
											isPinning: pinMutation.isPending,
										})}
									</div>
								</div>
							))}
						</div>
					</section>
				))}

				<div className="border-border/70 flex items-center justify-between gap-3 border-t pt-4">
					<Button
						variant="outline"
						size="sm"
						className="min-h-10"
						disabled={(params.page ?? 1) <= 1}
						onClick={() => changeParams({ page: (params.page ?? 1) - 1 })}
					>
						{m.common_previous()}
					</Button>
					<span className="text-muted-foreground text-xs">{m.user_downloads_page({ page: params.page ?? 1 })}</span>
					<Button
						variant="outline"
						size="sm"
						className="min-h-10"
						disabled={downloads.length < PAGE_LIMIT}
						onClick={() => changeParams({ page: (params.page ?? 1) + 1 })}
					>
						{m.common_next()}
					</Button>
				</div>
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

			<AutoDeletePreviewSection />

			<DownloadsSmartPanel series={series} />

			<DownloadsManagerControls
				params={params}
				onParamsChange={changeParams}
				selectedJobs={selectedJobs}
				allOnPageSelected={allOnPageSelected}
				onToggleAllOnPage={toggleAllOnPage}
				onBulkAction={(action) => detach(handleBulkAction(action))}
				isBulkBusy={batchMutation.isPending}
				wifiOnly={wifiOnly}
				onWifiOnlyChange={handleWifiOnlyChange}
			/>

			{renderDownloadLists()}
		</div>
	);
}
