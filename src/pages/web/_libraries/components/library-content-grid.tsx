import type { MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import { RefreshCw, Search } from "lucide-react";
import { useEffect, useRef } from "react";
import { useInView } from "react-intersection-observer";
import type { metadataCardFields } from "@/client/utils/fields";
import { AppEmptyState } from "@/components/app-states";
import { MetadataCard } from "@/components/cards/metadata-card";
import { LazyRender } from "@/components/lazy-render";
import { SimpleAnimation } from "@/components/simple-animation";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";
import type { LibraryCardSize, LibraryViewMode } from "@/utils/library-view-preferences";
import { LibraryContentList } from "./library-content-list";

export const CARD_SIZE_GRID_CLASS: Record<LibraryCardSize, string> = {
	compact: "grid grid-cols-3 gap-x-2 gap-y-6 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-10",
	normal: "poster-shelf",
	large: "grid grid-cols-1 gap-x-4 gap-y-10 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
};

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

export function LibraryContentGrid({
	validMetadata,
	view = "grid",
	cardSize = "normal",
	isLoadingMore,
	hasNextPage,
	hasError,
	onLoadMore,
}: {
	validMetadata: Array<RequireFields<MetadataWithRelation, typeof metadataCardFields>>;
	view?: LibraryViewMode;
	cardSize?: LibraryCardSize;
	isLoadingMore?: boolean;
	hasNextPage?: boolean;
	hasError?: boolean;
	onLoadMore?: () => void;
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
			<div className="cinema-shell py-10 lg:py-16">
				<SimpleAnimation>
					<AppEmptyState icon={Search} title={m.components_search_no_results()} description={m.web_change_search_hint()} />
				</SimpleAnimation>
			</div>
		);
	}

	if (view === "list") {
		return (
			<>
				<LibraryContentList items={validMetadata} />
				{hasNextPage && (
					<div className="flex min-h-15 justify-center py-8">
						<LoadMoreFeedback isLoadingMore={isLoadingMore} hasError={hasError} onLoadMore={onLoadMore} />
					</div>
				)}
			</>
		);
	}

	return (
		<main className="cinema-shell py-8">
			<div className={CARD_SIZE_GRID_CLASS[cardSize]}>
				{validMetadata.map((content) => (
					<LazyRender key={content.id} minHeight={340} rootMargin="350px 0px" className="flex justify-center">
						{() => (
							<SimpleAnimation direction="up" duration={240} className="w-full">
								<MetadataCard
									metadata={content}
									fluid
									transitionName={`title-${content.id}`}
									size={cardSize === "large" ? "lg" : "default"}
								/>
							</SimpleAnimation>
						)}
					</LazyRender>
				))}
			</div>

			{hasNextPage && (
				<div ref={loadMoreRef} className="mt-8 flex min-h-15 justify-center py-8">
					<LoadMoreFeedback isLoadingMore={isLoadingMore} hasError={hasError} onLoadMore={onLoadMore} />
				</div>
			)}
		</main>
	);
}
