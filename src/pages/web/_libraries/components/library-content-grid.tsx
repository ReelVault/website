import type { CatalogGroup } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { Film, RefreshCw, Search } from "lucide-react";
import { type Ref, useEffect, useRef } from "react";

import type { MetadataCardMetadata } from "@/client/utils/fields";
import { AppEmptyState } from "@/components/app-states";
import { MetadataCard } from "@/components/cards/metadata-card";
import { MetadataCardActionsProvider } from "@/components/cards/metadata-card-actions-provider";
import { LazyRender } from "@/components/lazy-render";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useInView } from "@/hooks/use-in-view";
import { m } from "@/paraglide/messages";
import { libraryGroupSections } from "@/utils/library-grouping";
import type { LibraryCardSize, LibraryViewMode } from "@/utils/library-view-preferences";

import { CARD_SIZE_GRID_CLASS } from "./library-content-grid.utils";
import { LibraryContentList } from "./library-content-list";

function LoadMoreFeedback({
	isLoadingMore,
	hasError,
	onLoadMore,
}: {
	isLoadingMore?: boolean;
	hasError?: boolean;
	onLoadMore?: () => void;
}) {
	return (
		<>
			{hasError && !isLoadingMore && (
				<Button type="button" variant="outline" size="sm" onClick={onLoadMore}>
					<RefreshCw className="mr-1 size-3" />
					{m.common_try_again()}
				</Button>
			)}
			{isLoadingMore && (
				<div className="text-muted-foreground flex items-center gap-2 text-sm">
					<Spinner />
					<span>{m.web_loading_more_titles()}</span>
				</div>
			)}
		</>
	);
}

type CardMetadata = MetadataCardMetadata;

function GroupHeading({ label, count }: { label: string; count: number }) {
	return (
		<div className="cinema-section-heading mb-4">
			<h2 className="flex items-baseline gap-2">
				{label}
				<span className="text-muted-foreground text-xs font-normal tabular-nums">{m.common_items_count({ count })}</span>
			</h2>
		</div>
	);
}

function PosterGrid({ items, cardSize }: { items: CardMetadata[]; cardSize: LibraryCardSize }) {
	return (
		<MetadataCardActionsProvider>
			<div className={CARD_SIZE_GRID_CLASS[cardSize]}>
				{items.map((content) => (
					<LazyRender
						key={content.id}
						heightKey={`${cardSize}:${content.id}`}
						minHeight={340}
						rootMargin="350px 0px"
						className="flex justify-center"
					>
						{() => <MetadataCard metadata={content} fluid size={cardSize === "large" ? "lg" : "default"} />}
					</LazyRender>
				))}
			</div>
		</MetadataCardActionsProvider>
	);
}

export function LibraryContentGrid({
	validMetadata,
	view = "grid",
	cardSize = "normal",
	isLoadingMore,
	hasNextPage,
	hasError,
	hasActiveFilters = false,
	canManageLibraries = false,
	onResetFilters,
	onLoadMore,
	groups,
}: {
	validMetadata: CardMetadata[];
	view?: LibraryViewMode;
	cardSize?: LibraryCardSize;
	isLoadingMore?: boolean;
	hasNextPage?: boolean;
	hasError?: boolean;
	hasActiveFilters?: boolean;
	canManageLibraries?: boolean;
	onResetFilters?: () => void;
	onLoadMore?: () => void;
	/** Whole-result group counts from the server envelope, used only to segment the loaded rows. */
	groups?: CatalogGroup[];
}) {
	const { ref: loadMoreRef, inView } = useInView({
		rootMargin: "300px",
	});
	const onLoadMoreRef = useRef(onLoadMore);
	useEffect(() => {
		onLoadMoreRef.current = onLoadMore;
	});

	useEffect(() => {
		// A failed page must not re-trigger immediately: hasNextPage stays true and
		// isLoadingMore flips back to false, which used to create a request loop.
		if (inView && hasNextPage && !isLoadingMore && !hasError) {
			onLoadMoreRef.current?.();
		}
	}, [inView, hasNextPage, isLoadingMore, hasError]);

	if (validMetadata.length === 0) {
		return (
			<div className="cinema-canvas py-10 lg:py-16">
				{hasActiveFilters ? (
					<AppEmptyState
						icon={Search}
						title={m.components_search_no_results()}
						description={m.web_change_search_hint()}
						action={
							onResetFilters ? (
								<Button type="button" variant="outline" size="sm" onClick={onResetFilters}>
									{m.web_filters_clear_all()}
								</Button>
							) : undefined
						}
					/>
				) : (
					<AppEmptyState
						icon={Film}
						title={m.web_library_empty_title()}
						description={m.web_library_empty_description()}
						action={
							canManageLibraries ? (
								<Button nativeButton={false} variant="outline" size="sm" render={<Link to="/admin/libraries" />}>
									{m.admin_nav_libraries()}
								</Button>
							) : undefined
						}
					/>
				)}
			</div>
		);
	}

	const sections = libraryGroupSections(groups, validMetadata);
	const loadMore = (ref?: Ref<HTMLDivElement>) =>
		hasNextPage ? (
			<div ref={ref} className="mt-8 flex min-h-15 justify-center py-8">
				<LoadMoreFeedback isLoadingMore={isLoadingMore} hasError={hasError} onLoadMore={onLoadMore} />
			</div>
		) : null;

	if (sections.length > 0) {
		if (view === "list") {
			return (
				<>
					{sections.map((section) => (
						<section key={section.key} aria-label={section.label} className="py-2">
							<div className="cinema-canvas pt-4">
								<GroupHeading label={section.label} count={section.count} />
							</div>
							<LibraryContentList items={section.items} />
						</section>
					))}
					{loadMore(loadMoreRef)}
				</>
			);
		}

		return (
			<div className="cinema-canvas py-8">
				<div className="flex flex-col gap-10">
					{sections.map((section) => (
						<section key={section.key} aria-label={section.label}>
							<GroupHeading label={section.label} count={section.count} />
							<PosterGrid items={section.items} cardSize={cardSize} />
						</section>
					))}
				</div>
				{loadMore(loadMoreRef)}
			</div>
		);
	}

	if (view === "list") {
		return (
			<>
				<LibraryContentList items={validMetadata} />
				{loadMore(loadMoreRef)}
			</>
		);
	}

	return (
		<div className="cinema-canvas py-8">
			<PosterGrid items={validMetadata} cardSize={cardSize} />
			{loadMore(loadMoreRef)}
		</div>
	);
}
