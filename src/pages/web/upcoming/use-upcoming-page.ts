import { useNavigate, useSearch } from "@tanstack/react-router";
import type { DiscoverTypeFilter } from "@/client/discover-api";
import { useUpcoming } from "@/client/hooks/use-upcoming";
import { detach } from "@/lib/detach";
import { resolveUpcomingRange, UPCOMING_PAGE_SIZE, type UpcomingPageSearch, upcomingSearchWithPage } from "@/types/upcoming-search";
import { groupUpcomingByDay } from "./utils/upcoming-calendar";

/** The URL owns the range, filters and page; every request goes to the server with that page. */
export function useUpcomingPage() {
	const search = useSearch({ from: "/_web/upcoming" });
	const navigate = useNavigate({ from: "/upcoming" });
	const range = resolveUpcomingRange(search);
	const page = search.page ?? 1;
	const query = useUpcoming({
		from: range.from,
		to: range.to,
		libraryId: search.libraryId,
		type: search.type,
		page,
		limit: UPCOMING_PAGE_SIZE,
	});
	const response = query.data;

	const changeFilters = (patch: UpcomingPageSearch) => {
		detach(navigate({ search: (prev) => ({ ...prev, ...patch, page: undefined }), replace: true }));
	};

	return {
		query,
		groups: groupUpcomingByDay(response?.data ?? []),
		filters: { from: range.from, to: range.to, libraryId: search.libraryId, type: search.type ?? "any" },
		page: response?.page ?? page,
		total: response?.total ?? 0,
		totalPages: response?.totalPages ?? 0,
		actions: {
			setFrom: (from: string) => changeFilters({ from: from === "" ? undefined : from }),
			setTo: (to: string) => changeFilters({ to: to === "" ? undefined : to }),
			setLibrary: (libraryId: string | null) =>
				changeFilters({ libraryId: libraryId === null || libraryId === "all" ? undefined : libraryId }),
			setType: (type: DiscoverTypeFilter | null) => changeFilters({ type: type === null || type === "any" ? undefined : type }),
			setPage: (next: number) => {
				detach(navigate({ search: (prev) => upcomingSearchWithPage({ ...prev }, next), resetScroll: false }));
			},
		},
	};
}
