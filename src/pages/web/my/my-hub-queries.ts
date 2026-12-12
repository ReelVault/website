import { queryOptions } from "@tanstack/react-query";
import { reelvault } from "@/client/client";
import { seedMetadataStates } from "@/client/hooks/metadata-state";
import type { DownloadsListParams } from "@/client/hooks/use-downloads";
import { metadataCardFields, watchlistFields } from "@/client/utils/fields";
import { discoveryKeys, downloadKeys, meRatingsKeys, metadataKeys, watchedHistoryKeys, watchlistKeys } from "@/client/utils/query-keys";
import { resolveUpcomingRange } from "@/types/upcoming-search";

/** Small previews: every limit goes to the server, nothing is sliced in the browser. */
export const MY_HUB_TITLE_LIMIT = 12;
export const MY_HUB_HISTORY_LIMIT = 6;
export const MY_HUB_UPCOMING_LIMIT = 6;
export const MY_HUB_DOWNLOADS_LIMIT = 6;

/** One cutoff per page load keeps the query key stable across renders. */
const PAGE_LOADED_AT = new Date();

export function watchAgainQuery(now: Date = PAGE_LOADED_AT) {
	return {
		fields: metadataCardFields,
		lastWatchedTo: new Date(now.getTime() - 30 * 86_400_000).toISOString(),
		limit: MY_HUB_TITLE_LIMIT,
		sortBy: "rating",
		sortOrder: "desc",
		watchedStatus: "watched",
	} as const;
}

export function watchlistPreviewQuery() {
	return {
		fields: watchlistFields,
		hydrate: true,
		limit: MY_HUB_TITLE_LIMIT,
		page: 1,
		sortBy: "createdAt",
		sortOrder: "desc",
	} as const;
}

export function ratingsPreviewQuery() {
	return { limit: MY_HUB_TITLE_LIMIT, page: 1, sortBy: "rating" } as const;
}

export function myHubUpcomingParams(now: Date = PAGE_LOADED_AT) {
	return { ...resolveUpcomingRange({}, now), limit: MY_HUB_UPCOMING_LIMIT, page: 1 };
}

export const MY_HUB_DOWNLOADS_PARAMS: DownloadsListParams = {
	limit: MY_HUB_DOWNLOADS_LIMIT,
	page: 1,
	sortBy: "createdAt",
	sortOrder: "desc",
};

export const watchAgainQueryOptions = (now?: Date) => {
	const params = watchAgainQuery(now);

	return queryOptions({
		queryKey: metadataKeys.watchAgain(params),
		queryFn: async ({ client }) => {
			const page = await reelvault.metadata.getAll({ ...params, include: "state" });
			seedMetadataStates(client, page.data);

			return page;
		},
		staleTime: 60_000,
	});
};

export const watchlistPreviewQueryOptions = () => {
	const params = watchlistPreviewQuery();

	return queryOptions({
		queryKey: watchlistKeys.items(params),
		queryFn: () => reelvault.me.getWatchlist({ ...params, hydrate: true }),
		staleTime: 60_000,
	});
};

export const ratingsPreviewQueryOptions = () => {
	const params = ratingsPreviewQuery();

	return queryOptions({
		queryKey: meRatingsKeys.list(params),
		queryFn: () => reelvault.me.getRatings(params),
		staleTime: 60_000,
	});
};

export const myHubUpcomingQueryOptions = (now?: Date) => {
	const params = myHubUpcomingParams(now);

	return queryOptions({
		queryKey: discoveryKeys.upcoming(params),
		queryFn: () => reelvault.discover.getUpcoming(params),
		staleTime: 60_000,
	});
};

/** The preview uses its own bounded key, so it cannot reuse the full downloads list response. */
export const myHubDownloadsQueryKey = () => downloadKeys.listParams(MY_HUB_DOWNLOADS_PARAMS);

export const myHubHistoryQueryKey = () => watchedHistoryKeys.list(MY_HUB_HISTORY_LIMIT);
