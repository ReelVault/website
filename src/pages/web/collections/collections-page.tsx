import { PageHeader } from "@/components/page-header";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { CollectionsList, CollectionStates } from "./collections-view";
import { CollectionsToolbar } from "./components/collections-toolbar";
import { useCollectionsPage } from "./use-collections-page";

export default function CollectionsPage() {
	usePageTitle(m.navbar_collections());
	const { collections, isLoading, isError, refetch, filters, actions } = useCollectionsPage();

	return (
		<div className="cinema-page">
			<PageHeader title={m.web_collections_heading()}>
				<CollectionsToolbar
					query={filters.q}
					sort={filters.sort}
					minItems={filters.minItems}
					hasFilters={filters.hasFilters}
					counts={collections ? { shown: collections.data.length, total: collections.total ?? collections.data.length } : undefined}
					onQueryChange={actions.setQuery}
					onSortChange={actions.setSort}
					onMinItemsChange={actions.setMinItems}
					onClearFilters={actions.clearFilters}
				/>
			</PageHeader>

			<main id="main-content" tabIndex={-1} className="cinema-canvas relative">
				<CollectionStates
					isLoading={isLoading}
					isError={isError}
					collections={collections}
					filtered={filters.hasFilters}
					onRetry={() => detach(refetch())}
					onClearFilters={actions.clearFilters}
				/>
				<CollectionsList collections={collections} showContent={collections !== undefined && !isLoading} onPageChange={actions.setPage} />
			</main>
		</div>
	);
}
