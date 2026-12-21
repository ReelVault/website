import { COLLECTION_ITEMS_SORT } from "@reelvault/sdk/common/collection.constants";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { Check, Layers, Play, SquareStack, Tv } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";

import { reelvault } from "@/client/client";
import { useCollectionDetails } from "@/client/hooks/use-collections";
import { useEpisodes } from "@/client/hooks/use-episodes";
import { usePlaybackProgress } from "@/client/hooks/use-me-playback";
import { useMetadataCollection } from "@/client/hooks/use-metadata-queries";
import { mePlaybackKeys } from "@/client/utils/query-keys";
import { ApiImage } from "@/components/ui/api-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { Progress } from "@/components/ui/progress";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatDuration } from "@/utils/duration-utils";
import { preferredEpisodeMediaFile } from "@/utils/episode-play-navigation";
import { getScrollBehavior } from "@/utils/scroll-behavior";

import { usePlayerActions, usePlayerEpisodes, usePlayerInfo, usePlayerNextEpisode } from "../player-context";
import { PlayerControlButton } from "./player-control-button";

const SKELETON_ITEMS = ["drawer-sk-1", "drawer-sk-2", "drawer-sk-3", "drawer-sk-4", "drawer-sk-5", "drawer-sk-6"];

function DrawerSkeletonList() {
	return (
		<div className="flex flex-col gap-2 pb-6">
			{SKELETON_ITEMS.map((key) => (
				<div key={key} className="border-border/40 flex gap-3 rounded-xl border p-3">
					<div className="bg-muted aspect-video w-32 shrink-0 animate-pulse rounded-lg sm:w-40" />
					<div className="flex-1 space-y-2 py-1">
						<div className="bg-muted h-3 w-10 animate-pulse rounded" />
						<div className="bg-muted h-4 w-3/4 animate-pulse rounded" />
						<div className="bg-muted mt-2 h-3 w-full animate-pulse rounded" />
					</div>
				</div>
			))}
		</div>
	);
}

type CollectionItem = NonNullable<ReturnType<typeof useMetadataCollection>["data"]>["data"][number];
type EpisodeItem = NonNullable<ReturnType<typeof useEpisodes>["data"]>["data"][number];
/** Optional-shaped watched state: rows still render for episodes missing from the map. */
interface DrawerPlayback {
	totalEpisodes?: number;
	completedEpisodes?: number;
	episodes?: Record<string, { status?: string; progress?: { position?: number; duration?: number } | null }>;
}

type Seasons = ReturnType<typeof usePlayerEpisodes>["seasons"];
type CurrentEpisode = ReturnType<typeof usePlayerNextEpisode>["currentEpisode"];

function hasDrawerTarget(episodeId: string | null | undefined, isCollectionMode: boolean, collectionId: string | undefined): boolean {
	return (episodeId !== null && episodeId !== undefined) || (isCollectionMode && Boolean(collectionId));
}

function hasCollectionItems(isCollectionMode: boolean, count: number): boolean {
	return isCollectionMode && count > 0;
}

/** A suggestions failure is announced only when no cached batch exists to act on (mirrors the details gate). */
function suggestionsReadFailed(query: { isError: boolean; data: unknown }): boolean {
	return query.isError && query.data === undefined;
}

function activeSeasonIdFor(seasons: Seasons, selectedSeasonId: string | null, currentEpisode: CurrentEpisode): string | null {
	return selectedSeasonId ?? seasons.find((s) => s.seasonNumber === currentEpisode?.seasonNumber)?.id ?? seasons[0]?.id ?? null;
}

function headerBadgeFor(isCollectionMode: boolean, currentEpisode: CurrentEpisode): ReactNode {
	if (isCollectionMode) {
		return (
			<Badge weight="semibold" variant="primary">
				{m.player_collection_mode_badge()}
			</Badge>
		);
	}

	if (currentEpisode) {
		return (
			<Badge weight="semibold" variant="primary">
				{m.player_now_playing_badge({
					season: currentEpisode.seasonNumber,
					episode: currentEpisode.episodeNumber,
				})}
			</Badge>
		);
	}

	return null;
}

function DrawerTriggerButton({ isCollectionMode }: { isCollectionMode: boolean }) {
	const label = isCollectionMode ? m.web_movie_collection() : m.player_seasons_and_episodes();

	return (
		<PlayerControlButton description={label} ariaLabel={label} render={<DrawerTrigger aria-label={label} />}>
			{isCollectionMode ? <Layers className="size-5" aria-hidden="true" /> : <SquareStack className="size-5" aria-hidden="true" />}
		</PlayerControlButton>
	);
}

function DrawerHeaderContent({
	isCollectionMode,
	collectionName,
	collectionCount,
	seasons,
	activeSeasonId,
	onSelectSeason,
	playback,
	headerBadge,
}: {
	isCollectionMode: boolean;
	collectionName: string | undefined;
	collectionCount: number;
	seasons: ReturnType<typeof usePlayerEpisodes>["seasons"];
	activeSeasonId: string | null;
	onSelectSeason: (seasonId: string) => void;
	playback: DrawerPlayback | undefined;
	headerBadge: ReactNode;
}) {
	return (
		<DrawerHeader className="shrink-0 space-y-4 border-b text-left">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="space-y-1">
					<DrawerTitle>{isCollectionMode ? (collectionName ?? m.web_collections_kicker()) : m.player_seasons_episodes()}</DrawerTitle>
					<DrawerDescription className="flex items-center">
						{isCollectionMode ? (
							<span className="font-medium">{m.common_titles_count({ count: collectionCount })}</span>
						) : (
							<>
								{seasons.length > 0 && <span className="font-medium">{m.common_seasons_count({ count: seasons.length })}</span>}
								{playback?.totalEpisodes ? (
									<>
										<span className="bg-muted-foreground/50 size-1 rounded-full" />
										<span>
											{m.player_completed_of_total_episodes({
												completed: playback.completedEpisodes ?? 0,
												total: playback.totalEpisodes,
											})}
										</span>
									</>
								) : null}
							</>
						)}
					</DrawerDescription>
				</div>

				{headerBadge}
			</div>

			{!isCollectionMode && seasons.length > 0 && (
				<ScrollArea className="w-full whitespace-nowrap">
					<div className="flex w-max gap-2 py-1">
						{seasons.map((season) => {
							const isSelected = season.id === activeSeasonId;

							return (
								<Button
									key={season.id}
									type="button"
									aria-pressed={isSelected}
									variant={isSelected ? "default" : "outline"}
									size="sm"
									onClick={() => onSelectSeason(season.id)}
									selected={isSelected}
								>
									{season.seasonNumber === 0
										? m.player_special_episodes()
										: m.components_season_number_label({ number: season.seasonNumber })}
								</Button>
							);
						})}
					</div>
					<ScrollBar orientation="horizontal" className="invisible" />
				</ScrollArea>
			)}
		</DrawerHeader>
	);
}

function CollectionDetailsErrorNote({ onRetry }: { onRetry: () => void }) {
	return (
		<div className="flex items-center justify-between gap-3 pb-3">
			<p className="text-muted-foreground text-sm">{m.player_collection_details_failed_to_load()}</p>
			<Button type="button" variant="outline" size="sm" onClick={onRetry}>
				{m.common_try_again()}
			</Button>
		</div>
	);
}

function CollectionDrawerContent({
	detailsFailed,
	onRetryDetails,
	isPending,
	isError,
	hasData,
	onRetry,
	items,
	metadataId,
	suggestionsPending,
	suggestionsFailed,
	onRetrySuggestions,
	targetMediaFileIdFor,
	onSelect,
}: {
	detailsFailed: boolean;
	onRetryDetails: () => void;
	isPending: boolean;
	isError: boolean;
	hasData: boolean;
	onRetry: () => void;
	items: CollectionItem[];
	metadataId: string | undefined;
	suggestionsPending: boolean;
	suggestionsFailed: boolean;
	onRetrySuggestions: () => void;
	targetMediaFileIdFor: (id: string) => string | undefined;
	onSelect: (mediaFileId: string) => void;
}) {
	return (
		<>
			{detailsFailed && <CollectionDetailsErrorNote onRetry={onRetryDetails} />}
			<CollectionItemList
				isPending={isPending}
				isError={isError}
				hasData={hasData}
				onRetry={onRetry}
				items={items}
				metadataId={metadataId}
				suggestionsPending={suggestionsPending}
				suggestionsFailed={suggestionsFailed}
				onRetrySuggestions={onRetrySuggestions}
				targetMediaFileIdFor={targetMediaFileIdFor}
				onSelect={onSelect}
			/>
		</>
	);
}

function CollectionItemList({
	isPending,
	isError,
	hasData,
	onRetry,
	items,
	metadataId,
	suggestionsPending,
	suggestionsFailed,
	onRetrySuggestions,
	targetMediaFileIdFor,
	onSelect,
}: {
	isPending: boolean;
	isError: boolean;
	/** A failed refetch with cached rows keeps the list; the error needs no data. */
	hasData: boolean;
	onRetry: () => void;
	items: CollectionItem[];
	metadataId: string | undefined;
	suggestionsPending: boolean;
	suggestionsFailed: boolean;
	onRetrySuggestions: () => void;
	targetMediaFileIdFor: (id: string) => string | undefined;
	onSelect: (mediaFileId: string) => void;
}) {
	if (isPending) return <DrawerSkeletonList />;

	if (isError && !hasData) {
		return (
			<div className="text-muted-foreground flex h-48 flex-col items-center justify-center gap-3 px-4 text-center">
				<Layers className="size-10 opacity-20" />
				<p className="text-sm">{m.player_collection_failed_to_load()}</p>
				<Button type="button" variant="outline" size="sm" onClick={onRetry}>
					{m.common_try_again()}
				</Button>
			</div>
		);
	}

	if (items.length === 0) {
		return (
			<div className="text-muted-foreground flex h-48 flex-col items-center justify-center">
				<Layers className="mb-3 size-10 opacity-20" />
				<p className="text-sm">{m.player_collection_empty()}</p>
			</div>
		);
	}

	return (
		<>
			{suggestionsFailed && (
				<div className="flex items-center justify-between gap-3 pb-3">
					<p className="text-muted-foreground text-sm">{m.player_suggestions_failed_to_load()}</p>
					<Button type="button" variant="outline" size="sm" onClick={onRetrySuggestions}>
						{m.common_try_again()}
					</Button>
				</div>
			)}
			<div className="flex flex-col gap-2 pb-6">
				{items.map((movie, index) => {
					const poster = (movie.images ?? []).find((img) => img.imageType === "poster")?.data;
					const targetMediaFileId = targetMediaFileIdFor(movie.id);

					return (
						<DrawerItemRow
							key={movie.id}
							number={index + 1}
							title={movie.title}
							overview={movie.overview}
							imageFileId={poster?.id}
							imageCacheKey={poster?.updatedAt}
							imageAlt={movie.title}
							isCurrent={movie.id === metadataId}
							isDisabled={!targetMediaFileId || suggestionsPending}
							onSelect={() => targetMediaFileId && onSelect(targetMediaFileId)}
						/>
					);
				})}
			</div>
		</>
	);
}

function EpisodeItemList({
	isPending,
	isError,
	hasData,
	onRetry,
	episodes,
	playback,
	episodeId,
	currentMediaFileId,
	currentRowRef,
	onSelect,
}: {
	isPending: boolean;
	isError: boolean;
	/** A failed refetch with cached rows keeps the list; the error needs no data. */
	hasData: boolean;
	onRetry: () => void;
	episodes: EpisodeItem[];
	playback: DrawerPlayback | undefined;
	episodeId: string | null | undefined;
	currentMediaFileId: string | undefined;
	currentRowRef: { current: HTMLButtonElement | null };
	onSelect: (mediaFileId: string) => void;
}) {
	if (isPending) return <DrawerSkeletonList />;

	if (isError && !hasData) {
		return (
			<div className="text-muted-foreground flex h-48 flex-col items-center justify-center gap-3 px-4 text-center">
				<Tv className="size-10 opacity-20" />
				<p className="text-sm">{m.player_episodes_failed_to_load()}</p>
				<Button type="button" variant="outline" size="sm" onClick={onRetry}>
					{m.common_try_again()}
				</Button>
			</div>
		);
	}

	if (episodes.length === 0) {
		return (
			<div className="text-muted-foreground flex h-48 flex-col items-center justify-center">
				<Tv className="mb-3 size-10 opacity-20" />
				<p className="text-sm">{m.player_no_episodes_in_season()}</p>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-2 pb-6">
			{episodes.map((episode) => {
				const files = episode.mediaFiles;
				const defaultFile = preferredEpisodeMediaFile(files, episode.preferredMediaFileId);
				const targetMediaFileId = defaultFile?.id;
				const isCurrent = episode.id === episodeId || targetMediaFileId === currentMediaFileId;
				const progress = playback?.episodes?.[episode.id]?.progress;
				const progressPercent = progress?.duration ? Math.round(((progress.position ?? 0) / progress.duration) * 100) : 0;
				const isWatched = playback?.episodes?.[episode.id]?.status === "watched";

				return (
					<DrawerItemRow
						key={episode.id}
						ref={isCurrent ? (el) => (currentRowRef.current = el) : undefined}
						number={episode.episodeNumber}
						title={episode.title ?? m.player_episode_number_word({ number: episode.episodeNumber })}
						overview={episode.overview}
						imageFileId={episode.imageId}
						imageAlt={episode.title ?? m.player_episode_number_word({ number: episode.episodeNumber })}
						durationLabel={defaultFile?.duration ? formatDuration(defaultFile.duration) : undefined}
						isCurrent={isCurrent}
						isWatched={isWatched && !isCurrent}
						progressPercent={progressPercent > 0 && progressPercent < 100 ? progressPercent : undefined}
						isDisabled={!targetMediaFileId}
						onSelect={() => targetMediaFileId && onSelect(targetMediaFileId)}
					/>
				);
			})}
		</div>
	);
}

function useResolvedOpen(openProp: boolean | undefined, onOpenChangeProp: ((open: boolean) => void) | undefined) {
	const [internalOpen, setInternalOpen] = useState(false);

	return {
		isControlled: openProp !== undefined,
		isOpen: openProp ?? internalOpen,
		setIsOpen: onOpenChangeProp ?? setInternalOpen,
	};
}

export function PlayerEpisodesDrawer({
	open: openProp,
	onOpenChange: onOpenChangeProp,
	finalFocusRef,
}: {
	/** Controlled mode (footer shell): the trigger lives in the chrome and this renders only the drawer. Omit both for the standalone trigger+drawer. */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	finalFocusRef?: RefObject<HTMLElement | null>;
} = {}) {
	const { episodeId, mediaFileId: currentMediaFileId, metadataId } = usePlayerInfo();
	const { currentEpisode } = usePlayerNextEpisode();
	const { seasons } = usePlayerEpisodes();
	const actions = usePlayerActions();
	const navigate = useNavigate();
	const search = useSearch({ from: "/player/$id" });
	const isCollectionMode = Boolean(search.collection);
	const collectionId = search.collectionId;

	const { isOpen, setIsOpen, isControlled } = useResolvedOpen(openProp, onOpenChangeProp);
	const [selectedSeasonId, setSelectedSeasonId] = useState<string | null>(null);

	// Collection queries only while the drawer is open (like useEpisodes below).
	const collectionDetailsQuery = useCollectionDetails(collectionId ?? "", { enabled: isOpen });
	const sortMode = collectionDetailsQuery.data?.sortMode ?? "release_date";
	const collectionQuery = useMetadataCollection(collectionId ?? undefined, COLLECTION_ITEMS_SORT[sortMode], { enabled: isOpen });
	const collectionItems = collectionQuery.data?.data ?? [];
	// ONE batched call for every collection item's smart-play suggestion + watchlist
	// flag — per-item hooks fired N requests the moment the drawer opened.
	const collectionIds = collectionItems.map((movie) => movie.id);
	const collectionSuggestionsQuery = useQuery({
		queryKey: mePlaybackKeys.suggestionsBatch(collectionIds),
		queryFn: () => reelvault.me.getPlaybackSuggestionsBatch(collectionIds),
		enabled: hasCollectionItems(isCollectionMode, collectionIds.length),
		staleTime: 30_000,
	});
	const suggestionsById = new Map((collectionSuggestionsQuery.data?.suggestions ?? []).map((entry) => [entry.metadataId, entry]));

	const currentRowRef = useRef<HTMLButtonElement | null>(null);
	const hasScrolledToCurrentRef = useRef(false);

	const activeSeasonId = activeSeasonIdFor(seasons, selectedSeasonId, currentEpisode);

	// Whole-season read: useEpisodes without a page reads to the end, so the
	// season is never truncated by the server default page or a client cap.
	const episodesQuery = useEpisodes(episodeId && isOpen ? activeSeasonId : null);
	const episodes = episodesQuery.data?.data ?? [];

	// Per-title watched state feeds the checkmarks/progress rows — fetched only
	// while the drawer is open (the controller no longer preloads it).
	const playbackQuery = usePlaybackProgress(metadataId, { enabled: isOpen && metadataId.trim().length > 0 });
	// Optional-shaped view: rows render for episodes missing from the map.
	const playback:
		| {
				totalEpisodes?: number;
				completedEpisodes?: number;
				episodes?: Record<string, { status?: string; progress?: { position?: number; duration?: number } | null }>;
		  }
		| undefined = playbackQuery.data ?? undefined;

	// The list mounts only after the drawer opens (the query is enabled then) —
	// scroll once the episodes have actually rendered, not in handleOpenChange.
	useEffect(() => {
		if (!isOpen || episodesQuery.isPending || hasScrolledToCurrentRef.current) return;

		hasScrolledToCurrentRef.current = true;
		currentRowRef.current?.scrollIntoView({ block: "center", behavior: getScrollBehavior() });
	}, [episodesQuery.isPending, isOpen]);

	// If it is a movie and we are not in collection mode, do not render the button
	if (!hasDrawerTarget(episodeId, isCollectionMode, collectionId)) return null;

	const handleSelectEpisode = (targetMediaFileId: string) => {
		if (targetMediaFileId === currentMediaFileId) {
			setIsOpen(false);

			return;
		}

		// Explicit episode choice — the next episode must start playing even though
		// the controller instance (and its play intent) survives the navigation.
		actions.setUserPlayIntent(true);
		detach(() => actions.syncPlaybackProgress(true));
		setIsOpen(false);
		detach(() =>
			navigate({
				to: "/player/$id",
				params: { id: targetMediaFileId },
				search: isCollectionMode ? { collection: true, collectionId } : undefined,
				replace: true,
			}),
		);
	};

	const handleOpenChange = (open: boolean) => {
		setIsOpen(open);
		if (open) {
			// A fresh open re-anchors on the episode being watched: drop the season
			// the user last browsed for a previous episode.
			setSelectedSeasonId(null);
			hasScrolledToCurrentRef.current = false;
		}
	};

	const headerBadge = headerBadgeFor(isCollectionMode, currentEpisode);

	const targetMediaFileIdFor = (id: string) => suggestionsById.get(id)?.suggestion?.mediaFileId;

	return (
		<Drawer open={isOpen} onOpenChange={handleOpenChange} swipeDirection="right">
			{!isControlled && <DrawerTriggerButton isCollectionMode={isCollectionMode} />}

			<DrawerContent
				finalFocus={finalFocusRef}
				className="fixed inset-y-0 right-0 flex h-full w-full flex-col border-l sm:max-w-md md:max-w-lg"
			>
				<DrawerHeaderContent
					isCollectionMode={isCollectionMode}
					collectionName={collectionDetailsQuery.data?.name}
					collectionCount={collectionItems.length}
					seasons={seasons}
					activeSeasonId={activeSeasonId}
					onSelectSeason={setSelectedSeasonId}
					playback={playback}
					headerBadge={headerBadge}
				/>

				<div className="custom-scrollbar flex-1 overflow-y-auto px-4 py-3">
					{isCollectionMode ? (
						<CollectionDrawerContent
							detailsFailed={collectionDetailsQuery.isError && collectionDetailsQuery.data === undefined}
							onRetryDetails={() => detach(collectionDetailsQuery.refetch())}
							isPending={collectionQuery.isPending}
							isError={collectionQuery.isError}
							hasData={collectionQuery.data !== undefined}
							onRetry={() => detach(collectionQuery.refetch())}
							items={collectionItems}
							metadataId={metadataId}
							suggestionsPending={collectionSuggestionsQuery.isPending}
							suggestionsFailed={suggestionsReadFailed(collectionSuggestionsQuery)}
							onRetrySuggestions={() => detach(collectionSuggestionsQuery.refetch())}
							targetMediaFileIdFor={targetMediaFileIdFor}
							onSelect={handleSelectEpisode}
						/>
					) : (
						<EpisodeItemList
							isPending={episodesQuery.isPending}
							isError={episodesQuery.isError}
							hasData={episodesQuery.data !== undefined}
							onRetry={() => detach(episodesQuery.refetch())}
							episodes={episodes}
							playback={playback}
							episodeId={episodeId}
							currentMediaFileId={currentMediaFileId}
							currentRowRef={currentRowRef}
							onSelect={handleSelectEpisode}
						/>
					)}
				</div>
			</DrawerContent>
		</Drawer>
	);
}

interface DrawerItemRowProps {
	number: number;
	title: string;
	overview?: string | null;
	imageFileId?: string | null;
	imageCacheKey?: Date | string | null;
	imageAlt: string;
	durationLabel?: string;
	isCurrent: boolean;
	isWatched?: boolean;
	progressPercent?: number;
	isDisabled?: boolean;
	ref?: (el: HTMLButtonElement | null) => void;
	onSelect: () => void;
}

function DrawerItemRow({
	number,
	title,
	overview,
	imageFileId,
	imageCacheKey,
	imageAlt,
	durationLabel,
	isCurrent,
	isWatched = false,
	progressPercent = 0,
	isDisabled = false,
	ref,
	onSelect,
}: DrawerItemRowProps) {
	return (
		<button
			type="button"
			ref={ref}
			disabled={isDisabled}
			aria-current={isCurrent ? "true" : undefined}
			onClick={onSelect}
			className={cn(
				"group focus-visible:ring-primary focus-visible:ring-offset-background relative flex w-full cursor-pointer items-start gap-4 rounded-xl border p-3 text-left transition-[border-color,background-color,color,box-shadow] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
				isCurrent
					? "border-primary/60 bg-primary/[0.07] border-l-4 shadow-sm"
					: "bg-muted/30 hover:border-border/60 hover:bg-muted/60 border-transparent",
				isDisabled && "cursor-not-allowed opacity-50 grayscale-50",
			)}
		>
			{/* Number — readable, fixed slot independent of the thumbnail */}
			<div className="flex w-7 shrink-0 items-center justify-center pt-1">
				<span className={cn("text-base font-bold tabular-nums", isCurrent ? "text-primary" : "text-muted-foreground/70")}>{number}</span>
			</div>

			<div className="border-border/40 relative aspect-video w-24 shrink-0 overflow-hidden rounded-md border shadow-sm sm:w-32">
				<ApiImage fileId={imageFileId} cacheKey={imageCacheKey} alt={imageAlt} fill sizes="128px" zoom className="object-cover" />

				<div
					className={cn(
						"absolute inset-0 flex items-center justify-center bg-black/40 transition-opacity duration-300",
						isCurrent ? "opacity-100" : "opacity-0 group-hover:opacity-100 pointer-coarse:opacity-100",
					)}
				>
					<div className="bg-primary/90 text-primary-foreground flex size-9 items-center justify-center rounded-full shadow-lg transition-transform group-hover:scale-110 sm:size-10">
						<Play className="ml-1 size-4 fill-current sm:size-5" />
					</div>
				</div>

				{durationLabel && (
					<span className="absolute right-1.5 bottom-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-[0.625rem] font-medium text-white/90">
						{durationLabel}
					</span>
				)}
			</div>

			<div className="flex h-full min-w-0 flex-1 flex-col justify-center space-y-1.5 py-0.5">
				<div className="flex items-center gap-2">
					{isCurrent && (
						<Badge weight="semibold" variant="primary" size="xs" transform="uppercase">
							{m.player_playing_word()}
						</Badge>
					)}
					{isWatched && (
						<span className="text-success flex items-center gap-1 text-[0.6875rem] font-medium">
							<Check className="size-3.5" /> {m.player_watched_word()}
						</span>
					)}
				</div>

				<h4
					className={cn(
						"line-clamp-1 text-base font-semibold transition-colors",
						isCurrent ? "text-primary" : "text-foreground group-hover:text-foreground/90",
					)}
				>
					{title}
				</h4>

				{overview && <p className="text-muted-foreground line-clamp-2 text-sm leading-relaxed">{overview}</p>}

				{progressPercent > 0 && progressPercent < 100 && (
					<div className="flex items-center gap-2 pt-1">
						<Progress value={progressPercent} size="sm" className="flex-1" />
						<span className="text-muted-foreground shrink-0 text-[0.6875rem] tabular-nums">
							{m.common_percent_value({ value: progressPercent })}
						</span>
					</div>
				)}
			</div>
		</button>
	);
}
