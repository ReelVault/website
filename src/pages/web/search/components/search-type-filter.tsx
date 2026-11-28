import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { m } from "@/paraglide/messages";
import { SEARCH_FILTER_TYPES } from "@/types/search-params";

function typeLabel(type: string): string {
	switch (type) {
		case "movie":
			return m.web_search_filter_movies();
		case "tv_show":
			return m.web_search_filter_shows();
		case "person":
			return m.web_search_filter_people();
		case "collection":
			return m.web_search_filter_collections();
		case "genre":
			return m.web_search_filter_genres();
		case "keyword":
			return m.web_search_filter_keywords();
		case "company":
			return m.web_search_filter_companies();
		default:
			return m.common_all();
	}
}

/** Multi-select so `?types=movie,tv_show` round-trips; "All" clears the selection. */
export function SearchTypeFilter({ types, onChange }: { types: string | undefined; onChange: (types?: string) => void }) {
	const selected = types === undefined ? [] : types.split(",");
	const value = selected.length > 0 ? selected : ["all"];

	return (
		<ToggleGroup
			multiple
			variant="outline"
			size="sm"
			value={value}
			aria-label={m.web_search_filter_type_label()}
			className="flex-wrap"
			onValueChange={(next) => {
				if (next.includes("all") && selected.length > 0) {
					onChange();

					return;
				}
				const chosen = next.filter((type) => type !== "all");
				onChange(chosen.length > 0 ? chosen.join(",") : undefined);
			}}
		>
			{["all", ...SEARCH_FILTER_TYPES].map((type) => (
				<ToggleGroupItem key={type} value={type}>
					{typeLabel(type)}
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}
