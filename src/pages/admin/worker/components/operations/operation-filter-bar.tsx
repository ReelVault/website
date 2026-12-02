import { FilterChips } from "@/components/filter-chips";
import { SearchInput } from "@/components/search-input";
import { m } from "@/paraglide/messages";

type StatusFilterType = "all" | "pending" | "running" | "completed" | "failed" | "cancelled";

interface OperationFilterBarProps {
	searchQuery: string;
	onSearchChange: (value: string) => void;
	statusFilter: StatusFilterType;
	onStatusFilterChange: (status: StatusFilterType) => void;
	summary: {
		total: number;
		running: number;
		pending: number;
		completed: number;
		failed: number;
	};
}

export function OperationFilterBar({ searchQuery, onSearchChange, statusFilter, onStatusFilterChange, summary }: OperationFilterBarProps) {
	const filterTabs = [
		{ value: "all", label: m.common_all(), count: summary.total },
		{ value: "running", label: m.admin_worker_running_badge(), count: summary.running },
		{ value: "pending", label: m.admin_workers_queued(), count: summary.pending },
		{ value: "completed", label: m.admin_worker_finished(), count: summary.completed },
		{ value: "failed", label: m.admin_worker_error(), count: summary.failed },
	] as const;

	return (
		<div className="flex flex-wrap items-center justify-between gap-2.5 pt-3">
			<div className="flex-1 sm:max-w-xs">
				<SearchInput
					value={searchQuery}
					onChange={onSearchChange}
					placeholder={m.admin_workers_scheduled_filters_placeholder()}
					ariaLabel={m.admin_workers_scheduled_filters_placeholder()}
				/>
			</div>

			<FilterChips
				value={statusFilter}
				options={filterTabs.map((filter) => ({ value: filter.value, label: filter.label, count: filter.count }))}
				onChange={onStatusFilterChange}
				ariaLabel={m.admin_worker_operation_filter()}
				formatCount={(count) => m.admin_worker_filter_count({ count })}
			/>
		</div>
	);
}
