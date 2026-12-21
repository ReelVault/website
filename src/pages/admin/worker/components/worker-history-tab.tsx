import type { WorkerOperation } from "@reelvault/sdk";
import { useNavigate, useSearch } from "@tanstack/react-router";

import { useAdminJobs } from "@/client/hooks/use-admin-jobs";
import { useWorkerStats } from "@/client/hooks/use-worker-stats";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { FilterChips } from "@/components/filter-chips";
import { SimplePagination } from "@/components/simple-pagination";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { PurgeHistoryAction } from "./purge-history-action";
import { WorkerOperationCard } from "./worker-operation-card";
import type { WorkerTotals } from "./worker-utils";

type HistoryStatusFilter = "all" | WorkerOperation["status"];

/**
 * Operations history tab. Filter + page live in the URL (`?status=`, `?page=`)
 * so a reload or a shared link lands on the same view; the purge action lives
 * here because it is history-scoped.
 */
export function WorkerHistoryTab({ autoRefresh, onInspect }: { autoRefresh: boolean; onInspect: (operation: WorkerOperation) => void }) {
	const { status: statusFilter = "all", page: historyPage = 1 } = useSearch({ from: "/admin/worker" });
	const navigate = useNavigate({ from: "/admin/worker" });

	const setStatusFilter = (value: HistoryStatusFilter) => {
		detach(
			navigate({
				search: (prev) => ({ ...prev, status: value === "all" ? undefined : value, page: undefined }),
				replace: true,
			}),
		);
	};

	const setPage = (next: number) => {
		detach(navigate({ search: (prev) => ({ ...prev, page: next > 1 ? next : undefined }), replace: true }));
	};

	const { operations, total, totalPages, operationsQuery, cancelOperation, cancellingOperationId, resumeOperation, resumingOperationId } =
		useAdminJobs(undefined, 25, autoRefresh, statusFilter === "all" ? undefined : statusFilter, historyPage);

	// Chip counters reflect live queue totals (pending/running/…), same as the
	// KPI strip above the tabs.
	const statsQuery = useWorkerStats(autoRefresh);
	const totals: WorkerTotals = { waiting: 0, active: 0, completed: 0, failed: 0 };
	for (const worker of statsQuery.data ?? []) {
		totals.waiting += worker.stats.waiting;
		totals.active += worker.stats.active;
		totals.completed += worker.stats.completed;
		totals.failed += worker.stats.failed;
	}

	const historyStatus = {
		isLoading: operationsQuery.isLoading,
		isError: operationsQuery.isError,
		hasData: operationsQuery.data !== undefined,
	};
	const filters = [
		{ value: "all", label: m.common_all(), count: total },
		{ value: "pending", label: m.admin_workers_queued(), count: totals.waiting },
		{ value: "running", label: m.worker_status_in_progress(), count: totals.active },
		{ value: "completed", label: m.admin_worker_finished(), count: totals.completed },
		{ value: "failed", label: m.admin_worker_error(), count: totals.failed },
		// Live totals don't track cancellations — the chip works without a count.
		{ value: "cancelled", label: m.admin_workers_status_cancelled_word(), count: 0 },
	] as const;

	return (
		<AdminSection
			title={m.admin_worker_full_history()}
			badge={
				<Badge variant="secondary" font="mono" size="count">
					{total}
				</Badge>
			}
			actions={<PurgeHistoryAction />}
		>
			<div className="flex flex-col gap-4">
				<FilterChips
					value={statusFilter}
					options={filters}
					onChange={setStatusFilter}
					ariaLabel={m.admin_worker_status_filter()}
					formatCount={(count) => m.admin_worker_filter_count({ count })}
				/>

				{historyStatus.isLoading && (
					<div className="flex flex-col gap-3">
						<Skeleton className="h-28 w-full" />
						<Skeleton className="h-28 w-full" />
					</div>
				)}

				{historyStatus.isError && !historyStatus.hasData && (
					<AppErrorState
						title={m.admin_worker_data_error()}
						description={m.admin_worker_failed_to_fetch_list()}
						onRetry={() => detach(operationsQuery.refetch())}
					/>
				)}

				{!(historyStatus.isLoading || (historyStatus.isError && !historyStatus.hasData)) && operations.length === 0 && (
					<AppEmptyState
						title={m.admin_workers_no_history()}
						description={m.admin_worker_no_matching_ops()}
						variant="inline"
						className="p-8"
					/>
				)}

				<div className="flex flex-col gap-3">
					{operations.map((operationItem) => (
						<WorkerOperationCard
							key={operationItem.id}
							operation={operationItem}
							cancelling={cancellingOperationId === operationItem.id}
							resuming={resumingOperationId === operationItem.id}
							resumeOperation={resumeOperation}
							onInspect={onInspect}
							onCancel={cancelOperation}
						/>
					))}
				</div>

				<SimplePagination
					variant="admin"
					currentPage={historyPage}
					totalPages={totalPages}
					isLoading={historyStatus.isLoading}
					onPageChange={setPage}
				/>
			</div>
		</AdminSection>
	);
}
