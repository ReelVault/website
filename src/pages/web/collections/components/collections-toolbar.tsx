import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { m } from "@/paraglide/messages";
import { COLLECTION_MIN_ITEMS, type CollectionMinItems, type CollectionSort, isCollectionSort } from "@/types/search-params";

const ALL_TITLE_COUNTS = "all";

function parseMinItems(value: string): CollectionMinItems | undefined {
	return COLLECTION_MIN_ITEMS.find((count) => String(count) === value);
}

export function CollectionsToolbar({
	query,
	sort,
	minItems,
	hasFilters,
	counts,
	onQueryChange,
	onSortChange,
	onMinItemsChange,
	onClearFilters,
}: {
	query: string;
	sort: CollectionSort;
	minItems: CollectionMinItems | undefined;
	hasFilters: boolean;
	/** Undefined until the first response, so the result line never shows a placeholder count. */
	counts: { shown: number; total: number } | undefined;
	onQueryChange: (value: string) => void;
	onSortChange: (value: CollectionSort) => void;
	onMinItemsChange: (value: CollectionMinItems | undefined) => void;
	onClearFilters: () => void;
}) {
	return (
		<div className="cinema-surface flex flex-col gap-3 p-2 sm:flex-row sm:flex-wrap sm:items-center">
			<div className="sm:w-72">
				<SearchInput
					value={query}
					onChange={onQueryChange}
					placeholder={m.web_collections_search_placeholder()}
					ariaLabel={m.web_collections_search_placeholder()}
				/>
			</div>
			<Tabs
				value={minItems === undefined ? ALL_TITLE_COUNTS : String(minItems)}
				onValueChange={(value: string) => onMinItemsChange(parseMinItems(value))}
			>
				<TabsList aria-label={m.web_collections_min_titles_label()}>
					<TabsTrigger value={ALL_TITLE_COUNTS}>{m.common_all()}</TabsTrigger>
					{COLLECTION_MIN_ITEMS.map((count) => (
						<TabsTrigger key={count} value={String(count)}>
							{`${count}+`}
						</TabsTrigger>
					))}
				</TabsList>
			</Tabs>
			<Select
				value={sort}
				onValueChange={(value) => {
					if (isCollectionSort(value)) onSortChange(value);
				}}
			>
				<SelectTrigger aria-label={m.web_collections_sort_label()} className="w-full sm:w-44">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="name-asc">{m.web_collections_sort_name_asc()}</SelectItem>
					<SelectItem value="name-desc">{m.web_collections_sort_name_desc()}</SelectItem>
					<SelectItem value="newest">{m.web_collections_sort_newest()}</SelectItem>
				</SelectContent>
			</Select>
			{hasFilters && (
				<Button variant="ghost" onClick={onClearFilters}>
					{m.web_collections_clear_filters()}
				</Button>
			)}
			{counts !== undefined && (
				<p className="text-muted-foreground px-2 text-sm sm:ml-auto" aria-live="polite">
					{m.web_collections_result_count({ shown: counts.shown, total: counts.total })}
				</p>
			)}
		</div>
	);
}
