import type { DownloadsListItem } from "@reelvault/sdk/client";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { CircleAlert, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { DownloadBulkAction, DownloadsListParams } from "@/client/hooks/use-downloads";
import {
	useDeleteDownload,
	useDownloadBulkAction,
	useRetryDownload,
	useSetDownloadPinned,
	useUserDownloadQuota,
	useUserDownloads,
	useUserDownloadsPageInfo,
} from "@/client/hooks/use-downloads";
import type { DownloadBatchFailure } from "@/client/utils/download-batch";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { SimplePagination } from "@/components/simple-pagination";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedSearchParam } from "@/hooks/use-debounced-search-param";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { downloadsListParamsFromSearch, downloadsSearchFromListParams } from "@/types/search-params";
import { formatFileSize } from "@/utils/file-utils";
import { toast } from "@/utils/toast-facade";
import { translateCode } from "@/utils/translate-error";

import { UserPageHeader, UserSectionTitle } from "../components/user-ui";
import { ActiveDownloadCard } from "./components/active-download-card";
import { AutoDeletePreviewSection } from "./components/auto-delete-preview";
import { CompletedDownloadCard } from "./components/completed-download-card";
import { DownloadsManagerControls } from "./components/downloads-manager-controls";
import { DownloadsSmartPanel } from "./components/downloads-smart-panel";
import { FailedDownloadCard } from "./components/failed-download-card";
import { canRunDownloadAction } from "./download-actions";
import { groupDownloadsBySeries } from "./download-grouping";

function renderDownloadCard(
	job: DownloadsListItem,
	handlers: {
		// Dialog paths return the mutation promise so ConfirmAction stays open
		// (pending, trigger unreachable) until the delete settles.
		onDelete: (jobId: string) => Promise<void>;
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
	// The active card cancels immediately (no dialog), so its delete is
	// fire-and-forget here; the dialog cards above await the same handler.
	if (job.status === "pending" || job.status === "processing")
		return (
			<ActiveDownloadCard
				job={job}
				onDelete={(jobId) => {
					detach(handlers.onDelete(jobId));
				}}
			/>
		);

	return <FailedDownloadCard job={job} onDelete={handlers.onDelete} onRetry={handlers.onRetry} isRetrying={handlers.isRetrying} />;
}

export default function DownloadsPage() {
	const search = useSearch({ from: "/_user/downloads" });
	const navigate = useNavigate({ from: "/downloads" });
	const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());
	const [bulkFailures, setBulkFailures] = useState<readonly DownloadBatchFailure[]>([]);
	// Bumped on every view change, so a bulk action that finishes after the
	// view moved on can tell its result no longer belongs to the visible page.
	const viewGenerationRef = useRef(0);
	// The URL owns the settled search; the draft owns in-flight keystrokes and
	// writes back once it settles, so typing does not run a router transaction
	// per keystroke.
	const { inputValue: searchText, setInputValue: setSearchText } = useDebouncedSearchParam({
		debouncedUrlWrite: true,
		delay: 300,
		onChange: (q) => {
			detach(navigate({ search: (previous) => ({ ...previous, q, page: undefined }), replace: true, resetScroll: false }));
		},
		value: search.q ?? "",
	});

	// The address is the view: any change of it (page, filters, sort, search,
	// Back/Forward) starts a new generation and drops the selection and the
	// failure alert that described the previous view.
	const viewKey = `${search.q ?? ""}\u0000${search.status ?? ""}\u0000${search.type ?? ""}\u0000${search.sortBy ?? ""}\u0000${search.sortOrder ?? ""}\u0000${search.page ?? ""}`;
	const previousViewKey = useRef(viewKey);
	useEffect(() => {
		if (previousViewKey.current === viewKey) return;

		previousViewKey.current = viewKey;
		viewGenerationRef.current += 1;
		setSelectedIds(new Set());
		setBulkFailures([]);
	}, [viewKey]);

	const listParams = downloadsListParamsFromSearch(search);

	const { data: downloadsData, isLoading, isError, error, refetch } = useUserDownloads(listParams);
	const downloads = downloadsData ?? [];
	const { data: pageInfo } = useUserDownloadsPageInfo(listParams);
	const deleteMutation = useDeleteDownload();
	const retryMutation = useRetryDownload();
	const pinMutation = useSetDownloadPinned();
	const batchMutation = useDownloadBulkAction();
	const { data: quota } = useUserDownloadQuota(listParams);

	const groups = groupDownloadsBySeries(downloads);
	const series = groups.flatMap((group) =>
		group.metadataId !== null && group.type === "series" ? [{ id: group.metadataId, title: group.title }] : [],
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
			if (!allSelected) return new Set([...previous, ...downloads.map((job) => job.id)]);

			// Deselecting only drops this page's ids from the selection.
			const next = new Set(previous);
			for (const job of downloads) next.delete(job.id);

			return next;
		});
	};

	const handleBulkAction = async (action: DownloadBulkAction) => {
		const jobIds = selectedJobs.filter((job) => canRunDownloadAction(job, action)).map((job) => job.id);
		if (jobIds.length === 0) return;

		// A new action supersedes the previous one's failures, even if this one errors.
		setBulkFailures([]);

		const generation = viewGenerationRef.current;

		try {
			const result = await batchMutation.mutateAsync({ jobIds, action });
			// The view may have changed while the action ran; writing its
			// failures (or clearing the selection) would corrupt the new view.
			if (viewGenerationRef.current !== generation) return;
			setBulkFailures(result.failures);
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

	// Bulk actions only ever run on the visible page, so a view change (page,
	// filters, sort, search) drops the selection instead of carrying hidden
	// ids that would silently resurface on a later page. The failure alert
	// describes that same view, so it drops with the selection. The canonical
	// URL form keeps the `all` sentinels and the defaults out of the address.
	const changeParams = (patch: Partial<DownloadsListParams>, options?: { replace?: boolean }) => {
		detach(
			navigate({
				search: (previous) => downloadsSearchFromListParams({ ...downloadsListParamsFromSearch(previous), ...patch }),
				replace: options?.replace ?? true,
				resetScroll: false,
			}),
		);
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

		if (isError && downloadsData === undefined) {
			return <AppErrorState title={m.user_download_list_fetch_failed()} error={error} onRetry={() => detach(refetch())} />;
		}

		if (downloads.length === 0) {
			if ((search.q ?? "").trim() !== "") {
				return (
					<AppEmptyState
						title={m.user_downloads_no_matches()}
						description={m.web_change_search_hint()}
						action={
							<Button
								variant="outline"
								size="sm"
								onClick={() => {
									setSearchText("");
									changeParams({ q: undefined });
								}}
							>
								{m.components_search_clear()}
							</Button>
						}
					/>
				);
			}

			return <AppEmptyState title={m.user_no_prepared_files()} description={m.user_no_downloads_yet()} />;
		}

		return (
			<div className="flex flex-col gap-8">
				{groups.map((group) => (
					<section key={group.key}>
						<UserSectionTitle title={group.title} description={m.user_downloads_series_group_count({ count: group.jobs.length })} />
						<div className="flex flex-col gap-3">
							{group.jobs.map((job) => (
								<div key={job.id} className="flex items-start gap-2.5">
									<input
										type="checkbox"
										className="accent-primary mt-5 size-4 shrink-0"
										checked={selectedIds.has(job.id)}
										aria-label={m.user_downloads_select_job({ name: job.title ?? job.fileName ?? job.id })}
										onChange={() => toggleJob(job.id)}
									/>
									<div className="min-w-0 flex-1">
										{renderDownloadCard(job, {
											onDelete: handleDelete,
											onRetry: (jobId) => detach(handleRetry(jobId)),
											onTogglePin: (jobId, pinned) => detach(handleTogglePin(jobId, pinned)),
											isRetrying: retryMutation.isPending && retryMutation.variables === job.id,
											isPinning: pinMutation.isPending && pinMutation.variables.jobId === job.id,
										})}
									</div>
								</div>
							))}
						</div>
					</section>
				))}

				<SimplePagination
					currentPage={pageInfo?.page ?? 1}
					totalPages={Math.max(pageInfo?.totalPages ?? 1, 1)}
					onPageChange={(page) => changeParams({ page }, { replace: false })}
				/>
			</div>
		);
	};

	return (
		<div className="flex flex-col gap-10">
			<UserPageHeader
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
				params={listParams}
				onParamsChange={changeParams}
				search={searchText}
				onSearchChange={setSearchText}
				selectedJobs={selectedJobs}
				allOnPageSelected={allOnPageSelected}
				onToggleAllOnPage={toggleAllOnPage}
				onBulkAction={handleBulkAction}
				isBulkBusy={batchMutation.isPending}
			/>

			{bulkFailures.length > 0 && (
				<Card variant="danger" padding="compact" role="alert" className="gap-2">
					<div className="text-destructive flex items-center gap-2 text-sm font-semibold">
						<CircleAlert className="size-4" aria-hidden="true" />
						{m.user_downloads_bulk_failures_title()}
					</div>
					<ul className="text-destructive flex flex-col gap-1 text-xs">
						{bulkFailures.map((failure) => (
							<li key={failure.id}>
								{m.user_downloads_bulk_failure_item({
									name: downloads.find((job) => job.id === failure.id)?.title ?? failure.id,
									reason: translateCode(failure.code, m.downloads_bulk_failed()),
								})}
							</li>
						))}
					</ul>
				</Card>
			)}

			{renderDownloadLists()}
		</div>
	);
}
