import { ChevronRight, Play } from "lucide-react";

import { useContinueWatching } from "@/client/hooks/use-continue-watching";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { ContinueWatchingCard } from "@/components/cards/continue-watching-card";
import { PosterRowSkeleton } from "@/components/cards/poster-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { isContinueWatchingSortBy, isContinueWatchingSortOrder } from "@/utils/continue-watching-sort";

import DashboardSectionTitle from "../components/dashboard-section-title";

export default function DashboardContinueWatching() {
	const {
		query,
		items,
		pausedItems,
		sort,
		changeSort,
		resetProgress,
		resettingMediaFileId,
		dismiss,
		dismissingMetadataId,
		restore,
		restoringMediaFileId,
		markAsWatched,
		markingMediaFileId,
	} = useContinueWatching();

	const heading = (
		<DashboardSectionTitle
			icon={Play}
			category={m.web_watched_status_in_progress()}
			title={m.common_continue()}
			subtitle={m.web_continue_watching_subtitle()}
			size="compact"
		/>
	);

	if (query.isPending) {
		return (
			<section className="flex flex-col gap-6">
				{heading}
				<PosterRowSkeleton />
			</section>
		);
	}

	if (query.isError && query.data === undefined) {
		return (
			<section className="flex flex-col gap-6">
				{heading}
				<AppErrorState
					title={m.my_hub_continue_watching_error()}
					description={m.web_check_connection()}
					error={query.error}
					onRetry={() => detach(query.refetch())}
				/>
			</section>
		);
	}

	const refreshFailed = query.isError;
	if (items.length === 0 && pausedItems.length === 0) {
		return (
			<section className="flex flex-col gap-6">
				{heading}
				{refreshFailed && (
					<div className="flex flex-wrap items-center gap-3">
						<span className="text-destructive text-sm" role="status">
							{m.components_states_refresh_failed()}
						</span>
						<Button type="button" variant="outline" size="sm" onClick={() => detach(query.refetch())}>
							{m.common_try_again()}
						</Button>
					</div>
				)}
				{!refreshFailed && (
					<AppEmptyState title={m.my_hub_continue_watching_empty_title()} description={m.my_hub_continue_watching_empty_desc()} />
				)}
			</section>
		);
	}
	const sortControl = (
		<div className="flex items-center gap-2">
			<Select
				value={sort.sortBy}
				onValueChange={(value) => {
					if (isContinueWatchingSortBy(value)) changeSort({ ...sort, sortBy: value });
				}}
			>
				<SelectTrigger aria-label={m.web_cw_sort_label()} size="sm" className="w-36">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="lastWatched">{m.web_cw_sort_last_watched()}</SelectItem>
					<SelectItem value="title">{m.web_cw_sort_title()}</SelectItem>
					<SelectItem value="addedAt">{m.web_cw_sort_added()}</SelectItem>
				</SelectContent>
			</Select>
			<Select
				value={sort.sortOrder}
				onValueChange={(value) => {
					if (isContinueWatchingSortOrder(value)) changeSort({ ...sort, sortOrder: value });
				}}
			>
				<SelectTrigger aria-label={m.web_sort_order_label()} size="sm" className="w-28">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="asc">{m.web_ascending()}</SelectItem>
					<SelectItem value="desc">{m.web_descending()}</SelectItem>
				</SelectContent>
			</Select>
		</div>
	);

	return (
		<section className="flex flex-col gap-6">
			{refreshFailed && (
				<div className="flex flex-wrap items-center gap-3">
					<span className="text-destructive text-sm" role="status">
						{m.components_states_refresh_failed()}
					</span>
					<Button type="button" variant="outline" size="sm" onClick={() => detach(query.refetch())}>
						{m.common_try_again()}
					</Button>
				</div>
			)}
			{items.length === 0 && refreshFailed && heading}
			{items.length > 0 && (
				<>
					<DashboardSectionTitle
						icon={Play}
						category={m.web_watched_status_in_progress()}
						title={m.common_continue()}
						subtitle={m.web_continue_watching_subtitle()}
						size="compact"
					>
						{sortControl}
					</DashboardSectionTitle>

					<div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 scrollbar-none gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
						{items.map((item) => (
							<div
								key={item.mediaFileId}
								className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-0.5rem)] lg:w-[calc((100%-2rem)/3)] xl:w-[calc((100%-3rem)/4)] 2xl:w-[calc((100%-4rem)/5)]"
							>
								<ContinueWatchingCard
									item={item}
									isDismissing={dismissingMetadataId === item.metadata.id}
									onDismiss={(dismissedItem) => {
										detach(dismiss(dismissedItem));
									}}
									isMarkingWatched={markingMediaFileId === item.mediaFileId}
									onMarkWatched={(watchItem) => {
										detach(markAsWatched(watchItem));
									}}
								/>
							</div>
						))}
					</div>
				</>
			)}

			{pausedItems.length > 0 && (
				<Collapsible className="flex flex-col gap-4">
					{/* Compact disclosure, not a shelf title: it sits under the row and its left edge lines up with the cards. */}
					<CollapsibleTrigger render={<Button variant="ghost" tone="muted" size="sm" />} className="-ml-3 self-start sm:-ml-2.5">
						<ChevronRight className="size-4 transition-transform duration-200 group-data-panel-open/button:rotate-90" aria-hidden="true" />
						<span className="text-foreground text-sm font-semibold">{m.web_paused_section()}</span>
						<Badge variant="secondary" size="count">
							{m.web_paused_count({ count: pausedItems.length })}
						</Badge>
					</CollapsibleTrigger>
					<CollapsibleContent>
						<div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 scrollbar-none gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
							{pausedItems.map((item) => (
								<div
									key={item.mediaFileId}
									className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-0.5rem)] lg:w-[calc((100%-2rem)/3)] xl:w-[calc((100%-3rem)/4)] 2xl:w-[calc((100%-4rem)/5)]"
								>
									<ContinueWatchingCard
										item={item}
										isResetting={resettingMediaFileId === item.mediaFileId}
										onReset={(mediaFileId) => {
											detach(resetProgress(mediaFileId));
										}}
										isRestoring={restoringMediaFileId === item.mediaFileId}
										onRestore={(pausedItem) => {
											detach(restore(pausedItem));
										}}
										isMarkingWatched={markingMediaFileId === item.mediaFileId}
										onMarkWatched={(watchItem) => {
											detach(markAsWatched(watchItem));
										}}
									/>
								</div>
							))}
						</div>
					</CollapsibleContent>
				</Collapsible>
			)}
		</section>
	);
}
