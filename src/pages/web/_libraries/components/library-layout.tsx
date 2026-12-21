import type { Library, MetadataType, RequireFields } from "@reelvault/sdk";
import type { InfiniteData } from "@tanstack/react-query";
import { addTransitionType, startTransition, useEffect, useState, ViewTransition } from "react";

import { useCurrentUser } from "@/client/hooks/use-current-profile";
import {
	type LibraryMetadataResponse,
	useLibraryMetadataInfinite,
	type UseLibraryMetadataInfiniteFilters,
} from "@/client/hooks/use-library-metadata";
import { useLibraryViewPreferences } from "@/client/hooks/use-library-view-preferences";
import { useIsAdmin } from "@/client/hooks/use-viewer";
import { AppErrorState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { LIBRARY_METADATA_TYPES } from "@/utils/library-kind";
import {
	type LibraryCardSize,
	type LibrarySortBy,
	type LibrarySortOrder,
	type LibraryViewMode,
	setLibraryViewPreferences,
	setLibraryViewSort,
} from "@/utils/library-view-preferences";
import { runTransition } from "@/utils/view-transitions";

import { LibraryContentGrid } from "./library-content-grid";
import { CARD_SIZE_GRID_CLASS } from "./library-content-grid.utils";
import { LibraryHeader } from "./library-header";
import { LibraryToolbar } from "./library-toolbar";
import type { useLibraryLogic } from "./use-library-logic";

interface LibraryDisplayParams {
	libraryId: string;
	type: MetadataType;
	filters: UseLibraryMetadataInfiniteFilters;
}

type LibraryDisplay = ReturnType<typeof useLibraryDisplay>;

/** Owns the view-transition commit and the display snapshot the toolbar count reads. */
function useLibraryDisplay({ libraryId, type, filters }: LibraryDisplayParams) {
	const queryResult = useLibraryMetadataInfinite(libraryId, type, {
		limit: 40,
		filters,
	});

	// Render data is held in state: when filters change (new queryKey, data
	// briefly undefined) the old grid stays on screen and the fresh result is
	// committed in a Transition with type "filter" for the cross-fade.
	// Appending a page (infinite scroll) goes in directly, without animation.
	// We keep the response object in state (react-query preserves reference identity
	// via structural sharing) so the sync compares references, not flattened
	// arrays (each flatMap is a new array = infinite setState loop).
	const [displayData, setDisplayData] = useState<InfiniteData<LibraryMetadataResponse> | undefined>(queryResult.data);
	const [pendingFilterCommit, setPendingFilterCommit] = useState(false);
	const displayMetadata = displayData?.pages.flatMap((page) => page.data) ?? [];
	const fresh = queryResult.data;
	// The toolbar count and the grid must come from the same server envelope:
	// both read `displayData`, so a filter change never shows the new total
	// over the old grid while the transition commits.
	const totalCount = displayData?.pages[0]?.total ?? 0;
	// Whole-result group counts come from the first page envelope; later pages
	// repeat the same groups while appending rows inside them.
	const groups = displayData?.pages[0]?.groups;

	// State follows the query during render (React's "adjusting state when a prop changes" pattern), so the
	// grid never paints a frame behind the query: a filter change arms the transition commit below, and
	// without a pending filter fresh data is adopted straight away.
	if (!fresh && displayData && !pendingFilterCommit) setPendingFilterCommit(true);
	if (fresh && !pendingFilterCommit && fresh !== displayData) setDisplayData(fresh);

	useEffect(() => {
		if (!(fresh && pendingFilterCommit)) return;

		startTransition(() => {
			addTransitionType("filter");
			setDisplayData(fresh);
			setPendingFilterCommit(false);
		});
	}, [fresh, pendingFilterCommit]);

	return { queryResult, displayMetadata, totalCount, groups };
}

function LibraryInfiniteContent({
	display,
	view,
	cardSize,
	hasActiveFilters,
	canManageLibraries,
	onResetFilters,
}: {
	display: LibraryDisplay;
	view: LibraryViewMode;
	cardSize: LibraryCardSize;
	hasActiveFilters: boolean;
	canManageLibraries: boolean;
	onResetFilters: () => void;
}) {
	const { queryResult, displayMetadata, groups } = display;

	// First load (no data at all) → skeleton; when filters change
	// the old grid stays on screen until the fresh data commits.
	if (queryResult.isPending && displayMetadata.length === 0) return <GridSkeleton cardSize={cardSize} />;

	// A failed later page keeps the loaded grid; the grid offers its own retry.
	// The full error state is only for a read that never produced data: an
	// empty library answered by the server is data, so a failed refetch of it
	// keeps the (empty) grid instead of reporting a failed fetch.
	if (queryResult.isError && queryResult.data === undefined && displayMetadata.length === 0) {
		return (
			<div className="cinema-canvas py-10 lg:py-16">
				<AppErrorState
					title={m.web_library_contents_fetch_failed()}
					description={m.web_check_connection()}
					error={queryResult.error}
					onRetry={() => {
						detach(queryResult.refetch());
					}}
				/>
			</div>
		);
	}

	return (
		<ViewTransition update={{ default: "none", filter: "auto" }}>
			<div className="flex flex-col gap-4">
				{queryResult.isError && (
					<div className="cinema-canvas flex flex-wrap items-center gap-3">
						<span className="text-destructive text-sm" role="status">
							{m.components_states_refresh_failed()}
						</span>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => {
								detach(queryResult.refetch());
							}}
						>
							{m.common_try_again()}
						</Button>
					</div>
				)}
				<LibraryContentGrid
					validMetadata={displayMetadata}
					view={view}
					cardSize={cardSize}
					isLoadingMore={queryResult.isFetchingNextPage}
					hasNextPage={queryResult.hasNextPage}
					hasError={queryResult.isError}
					hasActiveFilters={hasActiveFilters}
					canManageLibraries={canManageLibraries}
					groups={groups}
					onResetFilters={onResetFilters}
					onLoadMore={() => {
						detach(queryResult.fetchNextPage());
					}}
				/>
			</div>
		</ViewTransition>
	);
}

const SKELETON_PLACEHOLDERS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"] as const;

function GridSkeleton({ cardSize }: { cardSize: LibraryCardSize }) {
	return (
		<div className="cinema-canvas py-8" aria-busy="true">
			<div className={CARD_SIZE_GRID_CLASS[cardSize]}>
				{SKELETON_PLACEHOLDERS.map((placeholder) => (
					<div key={placeholder} className="flex flex-col gap-3">
						<Skeleton className="aspect-2/3 w-full" />
						<Skeleton className="h-4 w-3/4" />
					</div>
				))}
			</div>
		</div>
	);
}

/** Filter changes commit inside a "filter" transition so the grid cross-fades instead of flashing. */
function filterUpdate<T>(setter: (value: T) => void) {
	return (value: T) => runTransition("filter", () => setter(value));
}

export function LibraryLayout({
	currentLibrary,
	allLibraries,
	logic,
}: {
	currentLibrary: RequireFields<Library, "id" | "type" | "name">;
	allLibraries: Array<RequireFields<Library, "id" | "name">>;
	/** Owned by LibraryView so its facets/genres queries start immediately, not after the library gate lifts. */
	logic: ReturnType<typeof useLibraryLogic>;
}) {
	const metadataType: MetadataType = LIBRARY_METADATA_TYPES[currentLibrary.type];
	const { state, actions, data, filters } = logic;
	const { profile } = useCurrentUser();
	const isAdmin = useIsAdmin();
	const viewPreferences = useLibraryViewPreferences();
	const display = useLibraryDisplay({ libraryId: currentLibrary.id, type: metadataType, filters });

	const updateView = (patch: Partial<Pick<typeof viewPreferences, "view" | "cardSize">>) => {
		if (!profile) return;
		setLibraryViewPreferences(profile.id, { ...viewPreferences, ...patch });
	};
	const rememberSort = (patch: { sortBy?: LibrarySortBy; sortOrder?: LibrarySortOrder }) => {
		if (!profile) return;
		setLibraryViewSort(profile.id, patch);
	};

	return (
		<div className="cinema-page">
			<LibraryHeader currentLibrary={currentLibrary} allLibraries={allLibraries} />

			<LibraryToolbar
				view={viewPreferences.view}
				cardSize={viewPreferences.cardSize}
				setView={(view) => updateView({ view })}
				setCardSize={(cardSize) => updateView({ cardSize })}
				libraryName={currentLibrary.name}
				totalItems={display.totalCount}
				searchTerm={state.searchTerm}
				setSearchTerm={actions.setSearchTerm}
				genres={data.availableGenres}
				facetCounts={data.facetCounts}
				selectedGenres={state.selectedGenresForFilter}
				setSelectedGenres={filterUpdate(actions.setSelectedGenresForFilter)}
				range={state.range}
				setRange={filterUpdate(actions.setRange)}
				yearRange={data.yearRange}
				ratingRange={state.ratingRange}
				setRatingRange={filterUpdate(actions.setRatingRange)}
				ratingRangeBounds={data.ratingRange}
				durationRange={state.durationRange}
				setDurationRange={filterUpdate(actions.setDurationRange)}
				durationBounds={data.durationRange}
				watchedStatus={state.watchedStatus}
				setWatchedStatus={filterUpdate(actions.setWatchedStatus)}
				userRating={state.userRating}
				setUserRating={filterUpdate(actions.setUserRating)}
				activeLetter={state.activeLetter}
				setActiveLetter={filterUpdate(actions.setActiveLetter)}
				decade={state.decade}
				setDecade={filterUpdate(actions.setDecade)}
				resolution={state.resolution}
				setResolution={filterUpdate(actions.setResolution)}
				audioLanguage={state.audioLanguage}
				setAudioLanguage={filterUpdate(actions.setAudioLanguage)}
				subtitleLanguage={state.subtitleLanguage}
				setSubtitleLanguage={filterUpdate(actions.setSubtitleLanguage)}
				groupBy={state.groupBy}
				setGroupBy={filterUpdate(actions.setGroupBy)}
				foldersFirst={state.foldersFirst}
				setFoldersFirst={filterUpdate(actions.setFoldersFirst)}
				unwatchedFirst={state.unwatchedFirst}
				setUnwatchedFirst={filterUpdate(actions.setUnwatchedFirst)}
				newIn7Days={state.newIn7Days}
				setNewIn7Days={filterUpdate(actions.setNewIn7Days)}
				sortBy={state.sortBy}
				setSortBy={(value) => {
					rememberSort({ sortBy: value });
					filterUpdate(actions.setSortBy)(value);
				}}
				sortOrder={state.sortOrder}
				setSortOrder={(value) => {
					rememberSort({ sortOrder: value });
					filterUpdate(actions.setSortOrder)(value);
				}}
				onReset={() => runTransition("filter", actions.resetFilters)}
			/>

			<main id="main-content" tabIndex={-1}>
				<LibraryInfiniteContent
					display={display}
					view={viewPreferences.view}
					cardSize={viewPreferences.cardSize}
					hasActiveFilters={state.hasActiveFilters}
					canManageLibraries={isAdmin}
					onResetFilters={() => runTransition("filter", actions.resetFilters)}
				/>
			</main>
		</div>
	);
}
