import { FilterChips } from "@/components/filter-chips";
import { SearchInput } from "@/components/search-input";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";

interface ScheduledTasksFiltersProps {
	searchQuery: string;
	onSearchChange: (query: string) => void;
	categoryFilter: string;
	onCategoryFilterChange: (filter: string) => void;
	totalCount: number;
	scheduledCount: number;
	activeCount: number;
}

export function ScheduledTasksFilters({
	searchQuery,
	onSearchChange,
	categoryFilter,
	onCategoryFilterChange,
	totalCount,
	scheduledCount,
	activeCount,
}: ScheduledTasksFiltersProps) {
	const filterButtons = [
		{ id: "all", label: m.common_all(), count: totalCount },
		{ id: "scheduled", label: m.admin_workers_scheduled_filter(), count: scheduledCount },
		{ id: "active", label: m.admin_workers_active_now(), count: activeCount },
	] as const;

	return (
		<Card padding="compact">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex-1 sm:max-w-md">
					<SearchInput
						value={searchQuery}
						onChange={onSearchChange}
						placeholder={m.admin_workers_jobs_search_placeholder()}
						ariaLabel={m.admin_workers_jobs_search_placeholder()}
					/>
				</div>

				<FilterChips
					value={categoryFilter}
					options={filterButtons.map((button) => ({ value: button.id, label: button.label, count: button.count }))}
					onChange={onCategoryFilterChange}
					ariaLabel={m.admin_workers_task_filter()}
					formatCount={(count) => m.admin_worker_filter_count({ count })}
				/>
			</div>
		</Card>
	);
}
