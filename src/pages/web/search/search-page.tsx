import { Search, Sparkles } from "lucide-react";
import { type ComponentProps, useState } from "react";

import { type PluginSearchItem, type PluginSearchProvider, usePluginSearch, usePluginSearchProvider } from "@/client/hooks/use-plugin-ui";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { PageHeader } from "@/components/page-header";
import { PageToolbar } from "@/components/page-toolbar";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { GLOBAL_SEARCH_INPUT_ID } from "@/lib/global-search";
import { m } from "@/paraglide/messages";
import { isPluginSearchSectionEnabled, setPluginSearchSectionEnabled } from "@/utils/search-plugin-section-preferences";

import { ExternalCatalogSection } from "./components/external-catalog-section";
import { SearchResults } from "./components/search-results";
import { SearchTypeFilter } from "./components/search-type-filter";
import { useSearchPage } from "./use-search-page";

const PLUGIN_SEARCH_LIMIT = 12;

export default function SearchPage() {
	usePageTitle(m.web_search_page_title());
	const {
		query,
		types,
		page,
		results,
		totalPages,
		isLoading,
		isFetching,
		isError,
		hasData,
		hasResults,
		refetch,
		actions: { setQuery, setTypes, setPage },
	} = useSearchPage();
	const hasMinimumQuery = query.trim().length >= 2;

	const searchProvider = usePluginSearchProvider();
	const [pluginSearchEnabled, setPluginSearchEnabled] = useState(isPluginSearchSectionEnabled);
	const {
		items: pluginResults,
		request,
		requestingItem,
		isRequesting,
		isFetching: isPluginFetching,
		isUnsettled: isPluginUnsettled,
	} = usePluginSearch(searchProvider, query, hasMinimumQuery && pluginSearchEnabled);
	const pluginItems = pluginResults.filter((item) => item.state !== "available").slice(0, PLUGIN_SEARCH_LIMIT);

	const handlePluginSearchToggle = (enabled: boolean) => {
		setPluginSearchEnabled(enabled);
		setPluginSearchSectionEnabled(enabled);
	};

	const handlePluginRequest = (item: PluginSearchItem) => {
		detach(() => request(item));
	};

	const isBusy = isFetching || isPluginFetching || isPluginUnsettled;
	const hasPluginSection = searchProvider !== null && pluginSearchEnabled && pluginItems.length > 0;
	const content = resolveSearchContent({
		isError,
		hasData,
		isLoading,
		isNativeFetching: isFetching,
		hasResults,
		hasPluginSection,
		hasMinimumQuery,
		isPluginUnsettled,
		query,
		page,
		totalPages,
		results,
		searchProvider,
		pluginItems,
		requestingItem,
		isRequesting,
		onPageChange: setPage,
		onPluginRequest: handlePluginRequest,
		onRetry: () => detach(refetch()),
	});

	return (
		<div className="cinema-page min-h-0">
			<PageHeader
				title={m.components_navbar_search_heading()}
				size="compact"
				actions={
					searchProvider ? (
						<div className="flex items-center gap-2">
							<Switch
								id="search-page-plugin-toggle"
								checked={pluginSearchEnabled}
								onCheckedChange={handlePluginSearchToggle}
								aria-label={m.components_search_plugin_toggle_label()}
							/>
							<Label htmlFor="search-page-plugin-toggle" tone="muted" size="xs" className="cursor-pointer">
								{m.components_search_plugin_toggle_label()}
							</Label>
						</div>
					) : undefined
				}
			/>

			<PageToolbar>
				<search aria-label={m.components_navbar_search_heading()} className="flex flex-wrap items-center gap-x-4 gap-y-2">
					<div className="min-w-56 flex-1">
						<SearchInput
							id={GLOBAL_SEARCH_INPUT_ID}
							autoFocus
							value={query}
							onChange={setQuery}
							ariaLabel={m.components_navbar_search_heading()}
							placeholder={m.components_search_placeholder()}
							isBusy={isBusy}
						/>
					</div>
					<SearchTypeFilter types={types} onChange={setTypes} />
				</search>
			</PageToolbar>

			<main id="main-content" tabIndex={-1} className="cinema-canvas py-8" aria-busy={isBusy}>
				{content}
			</main>
		</div>
	);
}

function resolveSearchContent({
	isError,
	hasData,
	isLoading,
	isNativeFetching,
	hasResults,
	hasPluginSection,
	hasMinimumQuery,
	isPluginUnsettled,
	query,
	page,
	totalPages,
	results,
	searchProvider,
	pluginItems,
	requestingItem,
	isRequesting,
	onPageChange,
	onPluginRequest,
	onRetry,
}: {
	isError: boolean;
	hasData: boolean;
	isLoading: boolean;
	isNativeFetching: boolean;
	hasResults: boolean;
	hasPluginSection: boolean;
	hasMinimumQuery: boolean;
	isPluginUnsettled: boolean;
	query: string;
	page: number;
	totalPages: number;
	results: ComponentProps<typeof SearchResults>["results"];
	searchProvider: PluginSearchProvider | null;
	pluginItems: PluginSearchItem[];
	requestingItem: PluginSearchItem | null;
	isRequesting: boolean;
	onPageChange: (page: number) => void;
	onPluginRequest: (item: PluginSearchItem) => void;
	onRetry: () => void;
}) {
	if (isLoading && !hasPluginSection) {
		return <AppLoadingState label={m.components_navbar_searching_catalog()} />;
	}

	if (hasResults || hasPluginSection) {
		// The plugin section renders on its own arrival: while the native query
		// is still loading only the plugin rows are in this wrapper, and the
		// native results join above them once they settle.
		return (
			<div className="flex flex-col gap-14">
				{isError && (
					<div className="flex flex-wrap items-center gap-3">
						<span className="text-destructive text-sm" role="status">
							{hasData ? m.components_states_refresh_failed() : m.components_search_failed()}
						</span>
						<Button type="button" variant="outline" size="sm" onClick={onRetry}>
							{m.common_try_again()}
						</Button>
					</div>
				)}
				{hasResults && (
					<SearchResults results={results} page={page} totalPages={totalPages} isLoading={isNativeFetching} onPageChange={onPageChange} />
				)}
				{searchProvider && hasPluginSection && (
					<ExternalCatalogSection
						provider={searchProvider}
						items={pluginItems}
						requestEndpoint={searchProvider.requestEndpoint}
						requestingItem={requestingItem}
						isRequesting={isRequesting}
						onRequest={onPluginRequest}
					/>
				)}
			</div>
		);
	}

	if (isError && !hasData) {
		return <AppErrorState title={m.components_search_failed()} description={m.web_check_connection()} onRetry={onRetry} />;
	}

	if (hasMinimumQuery && isPluginUnsettled) {
		// A plugin search for this term is still unsettled (debounce window or
		// in flight), so the native empty result is not yet the final answer.
		return <AppLoadingState label={m.components_navbar_searching_catalog()} />;
	}

	if (hasMinimumQuery) {
		return <AppEmptyState icon={Search} title={m.components_search_no_results()} description={m.navbar_search_no_results({ query })} />;
	}

	return (
		<AppEmptyState
			variant="inline"
			icon={Sparkles}
			title={m.components_search_start_typing()}
			description={m.components_search_min_chars_hint()}
		/>
	);
}
