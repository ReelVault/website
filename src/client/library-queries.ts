import type { LibraryType } from "@reelvault/sdk";
import { queryOptions } from "@tanstack/react-query";
import { reelvault } from "./client";
import { libraryDetailFields, libraryListFields } from "./utils/fields";
import { fetchAllPages } from "./utils/query-helpers";
import { libraryKeys } from "./utils/query-keys";

/**
 * Library list/detail query options, kept apart from `use-libraries` on purpose:
 * route files are part of the eager startup graph, and `/movies` + `/series`
 * redirect in `beforeLoad` — they need the options without pulling the hooks,
 * mutations and message imports of the full module.
 */
export const librariesQueryOptions = (type: LibraryType) =>
	queryOptions({
		queryKey: libraryKeys.list(type),
		// The server's default page limit is owner-configurable (as low as 5), so
		// an unbounded getAll would silently truncate typed library lists.
		queryFn: () => fetchAllPages((page) => reelvault.libraries.getAll({ type, limit: 100, page, fields: libraryListFields })),
		staleTime: Number.POSITIVE_INFINITY,
	});

export const libraryDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: libraryKeys.detail(id),
		queryFn: () => reelvault.libraries.getById(id, { fields: libraryDetailFields }),
		staleTime: 1000 * 60 * 10,
	});
