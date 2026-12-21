import type { WorkerJob, WorkerOperation } from "@reelvault/sdk";
import { cn } from "cn";
import { RotateCcw, X } from "lucide-react";
import { useState } from "react";

import { useAdminOperationJobs, useWorkerOperationActions } from "@/client/hooks/use-admin-jobs";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { SimplePagination } from "@/components/simple-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { OperationFilterBar } from "./operations/operation-filter-bar";
import { OperationItemRow } from "./operations/operation-item-row";
import { formatDate, getWorkerMeta, WORKER_ITEMS_PAGE_SIZE } from "./worker-utils";

interface OperationItemsTableProps {
	items: WorkerJob[];
	workerTimeouts: Map<string, number>;
	expandedItemIds: Set<string>;
	onToggleExpand: (id: string) => void;
	onRetry: (jobId: string) => void;
	retryingJobId?: string;
	totalPages: number;
	currentPage: number;
	onPageChange: (page: number) => void;
	isLoading: boolean;
}

function OperationItemsTable({
	items,
	caption,
	workerTimeouts,
	expandedItemIds,
	onToggleExpand,
	onRetry,
	retryingJobId,
	totalPages,
	currentPage,
	onPageChange,
	isLoading,
}: OperationItemsTableProps & { caption: string }) {
	return (
		<div className="flex flex-col gap-3 overflow-x-auto">
			<div className="border-border/60 bg-card/40 overflow-hidden rounded-xl border">
				<Table caption={caption}>
					<TableHeader>
						<TableRow className="border-b">
							<TableHead className="w-8" />
							<TableHead>{m.admin_workers_worker_type()}</TableHead>
							<TableHead>{m.common_status()}</TableHead>
							<TableHead>{m.admin_worker_stage_attempt()}</TableHead>
							<TableHead>{m.components_duration_label()}</TableHead>
							<TableHead className="w-24 text-right" />
						</TableRow>
					</TableHeader>
					<TableBody className="divide-border/40 divide-y">
						{items.map((item) => (
							<OperationItemRow
								key={item.id}
								item={item}
								timeoutMs={workerTimeouts.get(item.workerId)}
								isExpanded={expandedItemIds.has(item.id)}
								onToggleExpand={() => onToggleExpand(item.id)}
								onRetry={onRetry}
								isRetrying={retryingJobId === item.id}
							/>
						))}
					</TableBody>
				</Table>
			</div>

			{totalPages > 1 && (
				<SimplePagination
					variant="admin"
					currentPage={currentPage}
					totalPages={totalPages}
					isLoading={isLoading}
					onPageChange={onPageChange}
				/>
			)}
		</div>
	);
}

interface OperationPanelStatesProps {
	isLoading: boolean;
	isError: boolean;
	hasData: boolean;
	error: Error | null;
	onRetry: () => void;
	itemCount: number;
	total: number;
}

function OperationPanelStates({ isLoading, isError, hasData, error, onRetry, itemCount, total }: OperationPanelStatesProps) {
	return (
		<>
			{isLoading && (
				<div className="flex flex-col gap-2.5">
					<Skeleton className="h-12 w-full" />
					<Skeleton className="h-12 w-full" />
					<Skeleton className="h-12 w-full" />
					<Skeleton className="h-12 w-full" />
				</div>
			)}

			{!isLoading && isError && !hasData && <AppErrorState error={error} onRetry={onRetry} />}

			{!(isLoading || (isError && !hasData)) && itemCount === 0 && (
				<AppEmptyState
					title={m.admin_worker_no_matching_jobs()}
					description={total === 0 ? m.admin_worker_no_registered_items() : m.admin_worker_no_jobs_match()}
				/>
			)}
		</>
	);
}

interface WorkerOperationPanelProps {
	operation: WorkerOperation | null;
	workerTimeouts: Map<string, number>;
	isOpen?: boolean | undefined;
	onClose: () => void;
	onRefresh?: () => void;
}

/** Inline job inspector: filters, table and pagination stay on the worker page. */
export function WorkerOperationPanel({ operation, workerTimeouts, isOpen = true, onClose, onRefresh }: WorkerOperationPanelProps) {
	const [currentPage, setCurrentPage] = useState(1);
	const [searchQuery, setSearchQuery] = useState("");
	const debouncedSearch = useDebounce({ value: searchQuery, delay: 300 });
	const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "running" | "completed" | "failed" | "cancelled">("all");
	const [expandedItemIds, setExpandedItemIds] = useState<Set<string>>(new Set());
	const { retryJob, retryingJobId } = useWorkerOperationActions();

	const { items, summary, totalPages, total, isLoading, isError, refetch, query } = useAdminOperationJobs(
		operation?.id,
		{
			page: currentPage,
			limit: WORKER_ITEMS_PAGE_SIZE,
			status: statusFilter === "all" ? undefined : statusFilter,
			q: debouncedSearch || undefined,
		},
		isOpen,
	);

	const toggleExpand = (id: string) => {
		setExpandedItemIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}

			return next;
		});
	};

	const handleRefresh = () => {
		detach(refetch());
		onRefresh?.();
	};

	const handleSearchChange = (value: string) => {
		setSearchQuery(value);
		setCurrentPage(1);
	};

	const handleStatusFilterChange = (status: typeof statusFilter) => {
		setStatusFilter(status);
		setCurrentPage(1);
	};

	if (!(isOpen && operation)) return null;

	const meta = getWorkerMeta(operation.type);

	return (
		<AdminSection
			title={meta.title}
			description={m.admin_worker_operation_id_line({ id: operation.id, created: formatDate(operation.createdAt) })}
			badge={
				<Badge variant="secondary" font="mono" size="count">
					{m.admin_worker_jobs_total({ count: summary.total })}
				</Badge>
			}
			actions={
				<>
					<Button tone="muted" type="button" variant="outline" size="sm" onClick={handleRefresh} disabled={isLoading}>
						<RotateCcw className={cn("size-3.5", isLoading && "text-primary animate-spin")} aria-hidden="true" />
						{m.common_refresh()}
					</Button>
					<Button tone="muted" type="button" variant="ghost" size="sm" onClick={onClose}>
						<X className="size-3.5" aria-hidden="true" />
						{m.common_close()}
					</Button>
				</>
			}
			contentClassName="flex flex-col gap-4"
		>
			<OperationFilterBar
				searchQuery={searchQuery}
				onSearchChange={handleSearchChange}
				statusFilter={statusFilter}
				onStatusFilterChange={handleStatusFilterChange}
				summary={summary}
			/>

			<OperationPanelStates
				isLoading={isLoading}
				isError={isError}
				hasData={query.data !== undefined}
				error={query.error}
				onRetry={() => detach(refetch())}
				itemCount={items.length}
				total={total}
			/>

			{!isLoading && items.length > 0 && (
				<OperationItemsTable
					items={items}
					caption={meta.title}
					workerTimeouts={workerTimeouts}
					expandedItemIds={expandedItemIds}
					onToggleExpand={toggleExpand}
					onRetry={(jobId) => detach(retryJob(jobId))}
					retryingJobId={retryingJobId}
					totalPages={totalPages}
					currentPage={currentPage}
					onPageChange={setCurrentPage}
					isLoading={isLoading}
				/>
			)}
		</AdminSection>
	);
}
