import type { WorkerSummary } from "@reelvault/sdk";
import { Cog } from "lucide-react";
import { useState } from "react";

import { AppEmptyState } from "@/components/app-states";
import { FilterChips } from "@/components/filter-chips";
import { SearchInput } from "@/components/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SkeletonGrid } from "@/components/ui/skeleton";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { CATEGORY_NAMES } from "./scheduled-tasks-category-names";
import { WorkerQueueCard } from "./worker-queue-card";
import { getWorkerMeta } from "./worker-utils";

interface WorkerStatsGridProps {
	workerStats: WorkerSummary[];
	isLoading: boolean;
	isError: boolean;
}

/** Queue & pool cards with search + category filter, inside an AdminSection. */
export function WorkerStatsGrid({ workerStats, isLoading, isError }: WorkerStatsGridProps) {
	const [searchQuery, setSearchQuery] = useState("");
	const [categoryFilter, setCategoryFilter] = useState<string>("all");

	const categorySet = new Set<string>();
	for (const ws of workerStats) {
		categorySet.add(ws.category);
	}

	const categories = [...categorySet];

	const query = searchQuery.trim().toLowerCase();
	const hasActiveFilters = query !== "" || categoryFilter !== "all";

	const filteredStats = workerStats.filter((ws) => {
		const meta = getWorkerMeta(ws.id);
		const category = ws.category;
		if (categoryFilter !== "all" && category !== categoryFilter) {
			return false;
		}

		if (!query) return true;

		return ws.id.toLowerCase().includes(query) || ws.name.toLowerCase().includes(query) || meta.title.toLowerCase().includes(query);
	});

	return (
		<AdminSection
			title={m.admin_worker_queues_pools()}
			badge={
				<Badge variant="secondary" font="mono" size="count">
					{workerStats.length}
				</Badge>
			}
		>
			<div className="flex flex-col gap-4">
				<div className="flex flex-wrap items-center justify-end gap-2">
					<div className="w-44">
						<SearchInput
							value={searchQuery}
							onChange={setSearchQuery}
							placeholder={m.admin_workers_search_placeholder()}
							ariaLabel={m.admin_workers_search_placeholder()}
						/>
					</div>

					{categories.length > 1 && (
						<FilterChips
							value={categoryFilter}
							options={[
								{ value: "all", label: m.common_all() },
								...categories.map((category) => ({
									value: category,
									label: CATEGORY_NAMES[category]?.title ?? category,
								})),
							]}
							onChange={setCategoryFilter}
							ariaLabel={m.admin_worker_category_filter()}
						/>
					)}
				</div>

				{isLoading && <SkeletonGrid count={6} className="gap-3 sm:grid-cols-2 lg:grid-cols-3" itemClassName="h-28 w-full rounded-xl" />}

				{!(isLoading || isError) && filteredStats.length === 0 && (
					<AppEmptyState
						icon={Cog}
						title={hasActiveFilters ? m.admin_worker_no_matching_workers() : m.admin_worker_no_workers()}
						description={hasActiveFilters ? m.admin_worker_change_search_hint() : undefined}
						action={
							hasActiveFilters ? (
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={() => {
										setSearchQuery("");
										setCategoryFilter("all");
									}}
								>
									{m.admin_worker_clear_filters()}
								</Button>
							) : undefined
						}
						variant="inline"
						className="p-8"
					/>
				)}

				<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{filteredStats.map((ws) => (
						<WorkerQueueCard key={ws.id} worker={ws} />
					))}
				</div>
			</div>
		</AdminSection>
	);
}
