import { Layers } from "lucide-react";

import type { useCollections } from "@/client/hooks/use-collections";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { SimplePagination } from "@/components/simple-pagination";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

import { CollectionListCard } from "./components/collection-list-card";

type CollectionPage = NonNullable<ReturnType<typeof useCollections>["data"]>;

const SKELETON_KEYS = ["1", "2", "3", "4", "5", "6"] as const;

export function CollectionStates({
	isLoading,
	isError,
	collections,
	filtered,
	onRetry,
	onClearFilters,
}: {
	isLoading: boolean;
	isError: boolean;
	collections: CollectionPage | undefined;
	/** A search, title-count or sort is active, so an empty result means "no match", not "no collections". */
	filtered: boolean;
	onRetry: () => void;
	onClearFilters: () => void;
}) {
	const failed = isError && collections === undefined;
	const showContent = !(isLoading || failed);

	return (
		<>
			{isLoading && (
				<div
					className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
					role="status"
					aria-busy="true"
					aria-label={m.web_loading_collection()}
				>
					{SKELETON_KEYS.map((key) => (
						<Skeleton key={key} className="aspect-video" />
					))}
				</div>
			)}
			{failed && (
				<AppErrorState
					title={m.web_collections_fetch_failed()}
					description={m.web_check_connection()}
					onRetry={onRetry}
					className="max-w-xl"
				/>
			)}
			{showContent && collections?.data.length === 0 && !filtered && (
				<AppEmptyState
					icon={Layers}
					title={m.web_collections_empty_heading()}
					description={m.web_collections_appear_when_assigned()}
					className="max-w-xl"
				/>
			)}
			{showContent && collections?.data.length === 0 && filtered && (
				<AppEmptyState
					icon={Layers}
					title={m.web_collections_no_matches()}
					description={m.web_collections_no_matches_description()}
					action={
						<Button variant="outline" onClick={onClearFilters}>
							{m.web_collections_clear_filters()}
						</Button>
					}
					className="max-w-xl"
				/>
			)}
		</>
	);
}

export function CollectionsList({
	collections,
	showContent,
	onPageChange,
}: {
	collections: CollectionPage | undefined;
	showContent: boolean;
	onPageChange: (page: number) => void;
}) {
	return (
		<>
			{showContent && collections && collections.data.length > 0 && (
				<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
					{collections.data.map((collection) => (
						<LazyRender key={collection.id} minHeight={240} rootMargin="350px 0px">
							{() => <CollectionListCard collection={collection} />}
						</LazyRender>
					))}
				</div>
			)}
			{showContent && collections && collections.totalPages > 1 && (
				<div className="mt-12">
					<SimplePagination currentPage={collections.page} totalPages={collections.totalPages} onPageChange={onPageChange} />
				</div>
			)}
		</>
	);
}
