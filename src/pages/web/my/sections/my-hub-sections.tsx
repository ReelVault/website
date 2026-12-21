import type { DownloadStatus } from "@reelvault/sdk/common";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { useContinueWatching } from "@/client/hooks/use-continue-watching";
import { useUserDownloads } from "@/client/hooks/use-downloads";
import { useMetadataCards } from "@/client/hooks/use-metadata-queries";
import { useMeNavigation } from "@/client/hooks/use-viewer";
import { watchedHistoryQueryOptions } from "@/client/hooks/use-watched-history";
import { ContinueWatchingCard } from "@/components/cards/continue-watching-card";
import { MetadataCard } from "@/components/cards/metadata-card";
import { MetadataCardActionsProvider } from "@/components/cards/metadata-card-actions-provider";
import { PosterRow, PosterRowSkeleton } from "@/components/cards/poster-row";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { HistoryCard } from "@/pages/user/history/components/history-card";
import { UpcomingCard } from "@/pages/web/upcoming/components/upcoming-card";
import { m } from "@/paraglide/messages";
import { isNavigationEntryVisible } from "@/utils/viewer-navigation";

import { MyHubSection } from "../components/my-hub-section";
import {
	MY_HUB_DOWNLOADS_PARAMS,
	MY_HUB_HISTORY_LIMIT,
	myHubUpcomingQueryOptions,
	ratingsPreviewQueryOptions,
	watchAgainQueryOptions,
	watchlistPreviewQueryOptions,
} from "../my-hub-queries";

const SKELETON_KEYS = ["one", "two", "three", "four"] as const;

function CardsSkeleton() {
	return (
		<div className="flex gap-4 overflow-hidden" role="status" aria-busy="true" aria-label={m.components_states_loading()}>
			{SKELETON_KEYS.map((key) => (
				<div key={key} className="w-32 shrink-0 sm:w-48">
					<Skeleton className="aspect-video w-full" />
					<Skeleton className="mt-3 h-4 w-3/4" />
				</div>
			))}
		</div>
	);
}

function ListSkeleton() {
	return (
		<div className="flex flex-col gap-3" role="status" aria-busy="true" aria-label={m.components_states_loading()}>
			{SKELETON_KEYS.map((key) => (
				<Skeleton key={key} className="h-20" />
			))}
		</div>
	);
}

function downloadStatusLabel(status: DownloadStatus): string {
	if (status === "completed") return m.user_download_status_ready();
	if (status === "pending" || status === "processing") return m.user_transcoding_in_progress_dots();
	if (status === "failed") return m.user_downloads_status_failed();

	return m.common_cancelled();
}

function ratingBucketLabel(rating: number): string {
	if (rating === 0) return m.web_dislike_it();
	if (rating === 1) return m.web_like_it();

	return m.web_really_like_it();
}

export function ContinueWatchingSection() {
	const { query, items, resetProgress, resettingMediaFileId, dismiss, dismissingMetadataId, markAsWatched, markingMediaFileId } =
		useContinueWatching();

	return (
		<MyHubSection
			id="my-hub-continue-watching"
			title={m.web_row_continue_watching()}
			seeAll={{ to: "/dashboard" }}
			query={query}
			isEmpty={items.length === 0}
			emptyTitle={m.my_hub_continue_watching_empty_title()}
			emptyDescription={m.my_hub_continue_watching_empty_desc()}
			errorTitle={m.my_hub_continue_watching_error()}
			skeleton={<CardsSkeleton />}
		>
			<div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 scrollbar-none gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
				{items.map((item) => (
					<div key={item.mediaFileId} className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-0.5rem)] lg:w-[calc((100%-2rem)/3)]">
						<ContinueWatchingCard
							item={item}
							isResetting={resettingMediaFileId === item.mediaFileId}
							onReset={(mediaFileId) => {
								detach(resetProgress(mediaFileId));
							}}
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
		</MyHubSection>
	);
}

export function WatchlistSection() {
	const query = useQuery(watchlistPreviewQueryOptions());
	const items = query.data?.data.flatMap((item) => (item.metadata ? [item.metadata] : [])) ?? [];

	return (
		<MyHubSection
			id="my-hub-watchlist"
			title={m.components_navbar_watchlist_link()}
			seeAll={{ to: "/watchlist" }}
			query={query}
			isEmpty={items.length === 0}
			emptyTitle={m.my_hub_watchlist_empty_title()}
			emptyDescription={m.my_hub_watchlist_empty_desc()}
			errorTitle={m.my_hub_watchlist_error()}
			skeleton={<PosterRowSkeleton />}
		>
			<PosterRow items={items} label={m.components_navbar_watchlist_link()} />
		</MyHubSection>
	);
}

export function WatchAgainSection() {
	const query = useQuery(watchAgainQueryOptions());
	const items = query.data?.data ?? [];

	return (
		<MyHubSection
			id="my-hub-watch-again"
			title={m.my_hub_watch_again_title()}
			seeAll={{ to: "/movies", search: { watched: "watched", sortBy: "rating", sortOrder: "desc" } }}
			query={query}
			isEmpty={items.length === 0}
			emptyTitle={m.my_hub_watch_again_empty_title()}
			emptyDescription={m.my_hub_watch_again_empty_desc()}
			errorTitle={m.my_hub_watch_again_error()}
			skeleton={<PosterRowSkeleton />}
		>
			<PosterRow items={items} label={m.my_hub_watch_again_title()} />
		</MyHubSection>
	);
}

export function DownloadsSection() {
	const { navigation } = useMeNavigation();
	const downloadsVisible = isNavigationEntryVisible(navigation, "user", "downloads");
	const query = useUserDownloads(MY_HUB_DOWNLOADS_PARAMS, { enabled: downloadsVisible });
	const items = query.data ?? [];

	if (!downloadsVisible) return null;

	return (
		<MyHubSection
			id="my-hub-downloads"
			title={m.user_downloads_heading()}
			seeAll={{ to: "/downloads" }}
			query={query}
			isEmpty={items.length === 0}
			emptyTitle={m.my_hub_downloads_empty_title()}
			emptyDescription={m.my_hub_downloads_empty_desc()}
			errorTitle={m.my_hub_downloads_error()}
			skeleton={<ListSkeleton />}
		>
			<div className="flex flex-col gap-2">
				{items.map((job) => (
					<Link key={job.id} to="/downloads" className="block">
						<Card variant="subtle" padding="none">
							<div className="flex min-h-14 items-center justify-between gap-4 px-4 py-3">
								<span className="truncate text-sm font-medium">{job.title}</span>
								<span className="text-muted-foreground shrink-0 text-xs">{downloadStatusLabel(job.status)}</span>
							</div>
						</Card>
					</Link>
				))}
			</div>
		</MyHubSection>
	);
}

export function HistorySection() {
	const query = useInfiniteQuery(watchedHistoryQueryOptions(MY_HUB_HISTORY_LIMIT));
	const items = query.data?.pages[0]?.data ?? [];

	return (
		<MyHubSection
			id="my-hub-history"
			title={m.user_history_heading()}
			seeAll={{ to: "/history" }}
			query={query}
			isEmpty={items.length === 0}
			emptyTitle={m.my_hub_history_empty_title()}
			emptyDescription={m.my_hub_history_empty_desc()}
			errorTitle={m.my_hub_history_error()}
			skeleton={<ListSkeleton />}
		>
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
				{items.map((item) => (
					<HistoryCard key={item.id} item={item} />
				))}
			</div>
		</MyHubSection>
	);
}

export function RatedTitlesSection() {
	const ratingsQuery = useQuery(ratingsPreviewQueryOptions());
	const ratings = ratingsQuery.data?.data ?? [];
	const ids = ratings.map((rating) => rating.metadataId);
	const cardsQuery = useMetadataCards(ids);
	const cards = new Map(cardsQuery.data?.map((card) => [card.id, card]) ?? []);
	const items = ratings.flatMap((rating) => {
		const card = cards.get(rating.metadataId);

		return card ? [{ card, rating: rating.rating }] : [];
	});
	const query = {
		isPending: ratingsQuery.isPending || (ids.length > 0 && cardsQuery.isPending),
		isError: ratingsQuery.isError || cardsQuery.isError,
		error: ratingsQuery.error ?? cardsQuery.error,
		// The section gate reads this as "data present": a cold cards failure
		// with ratings already loaded must reach the error state, not pose as
		// an empty ratings list. With no ratings there are no cards to wait for.
		data: ratingsQuery.data !== undefined && (ids.length === 0 || cardsQuery.data !== undefined) ? ratingsQuery.data : undefined,
		refetch: async () => {
			await Promise.all([ratingsQuery.refetch(), cardsQuery.refetch()]);
		},
	};

	return (
		<MyHubSection
			id="my-hub-rated"
			title={m.my_hub_rated_title()}
			query={query}
			isEmpty={items.length === 0}
			emptyTitle={m.my_hub_rated_empty_title()}
			emptyDescription={m.my_hub_rated_empty_desc()}
			errorTitle={m.my_hub_rated_error()}
			skeleton={<PosterRowSkeleton />}
		>
			<MetadataCardActionsProvider>
				<div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
					{items.map(({ card, rating }) => (
						<MetadataCard key={card.id} metadata={card} fluid caption={ratingBucketLabel(rating)} />
					))}
				</div>
			</MetadataCardActionsProvider>
		</MyHubSection>
	);
}

export function ComingUpSection() {
	const query = useQuery(myHubUpcomingQueryOptions());
	const items = query.data?.data ?? [];

	return (
		<MyHubSection
			id="my-hub-coming-up"
			title={m.web_upcoming_title()}
			seeAll={{ to: "/upcoming" }}
			query={query}
			isEmpty={items.length === 0}
			emptyTitle={m.my_hub_coming_up_empty_title()}
			emptyDescription={m.my_hub_coming_up_empty_desc()}
			errorTitle={m.my_hub_coming_up_error()}
			skeleton={<ListSkeleton />}
		>
			<div className="grid grid-cols-1 gap-2 md:grid-cols-2">
				{items.map((card) => (
					<UpcomingCard key={`${card.type}-${card.id}`} card={card} />
				))}
			</div>
		</MyHubSection>
	);
}
