import type { MetadataGroupBy } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";

import type { LibrarySortBy } from "./use-library-logic";

const SORT_LABELS: Record<LibrarySortBy, () => string> = {
	title: () => m.admin_analytics_title_column(),
	sortTitle: () => m.web_title_custom_order(),
	releaseDate: () => m.common_release_year(),
	popularity: () => m.admin_metadata_popularity(),
	recentlyAdded: () => m.admin_media_sort_recently_added(),
	updatedAt: () => m.admin_media_sort_recently_updated(),
};

export function sortLabel(value: LibrarySortBy): string {
	return SORT_LABELS[value]();
}

const GROUP_LABELS: Record<MetadataGroupBy, () => string> = {
	none: () => m.web_library_group_none(),
	decade: () => m.web_library_group_decade(),
	genre: () => m.web_library_group_genre(),
};

export function groupLabel(value: MetadataGroupBy): string {
	return GROUP_LABELS[value]();
}
