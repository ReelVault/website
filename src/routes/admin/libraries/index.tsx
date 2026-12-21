import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { LIBRARY_SORT_OPTIONS } from "@/pages/admin/libraries/components/library-filter-bar.utils";

const AdminLibrariesPage = lazyRouteComponent(() => import("@/pages/admin/libraries/libraries-page"));

const LIBRARY_TYPE_OPTIONS = ["all", "movies", "tv_shows", "local_videos"] as const;

// Defaults ("all" type, "name" sort) never reach the URL, so they are not valid search values.
type LibraryTypeSearch = Exclude<(typeof LIBRARY_TYPE_OPTIONS)[number], "all">;
type LibrarySortSearch = Exclude<(typeof LIBRARY_SORT_OPTIONS)[number], "name">;

// zod-free validateSearch — see src/routes/admin/users/index.tsx.
interface AdminLibrariesSearch {
	q?: string;
	type?: LibraryTypeSearch;
	sort?: LibrarySortSearch;
}

function parseLibraryType(value: unknown): LibraryTypeSearch | undefined {
	const type = LIBRARY_TYPE_OPTIONS.find((candidate) => candidate === value);

	return type === undefined || type === "all" ? undefined : type;
}

function parseLibrarySort(value: unknown): LibrarySortSearch | undefined {
	const sort = LIBRARY_SORT_OPTIONS.find((candidate) => candidate === value);

	return sort === undefined || sort === "name" ? undefined : sort;
}

function adminLibrariesSearchValidator(search: Record<string, unknown>): AdminLibrariesSearch {
	return {
		q: typeof search.q === "string" && search.q !== "" ? search.q : undefined,
		type: parseLibraryType(search.type),
		sort: parseLibrarySort(search.sort),
	};
}

export const Route = createFileRoute("/admin/libraries/")({
	validateSearch: adminLibrariesSearchValidator,
	component: AdminLibrariesPage,
});
