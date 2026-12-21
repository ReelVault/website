import type { MediaFileListItem, MediaFileListQuery } from "@reelvault/sdk";
import { useQuery } from "@tanstack/react-query";
import { startTransition } from "react";

import { reelvault } from "@/client/client";
import { mediaKeys } from "@/client/utils/query-keys";
import { MEDIA_FILES_PAGE_SIZE } from "@/types/search-params";

interface UseMediaFilesOptions {
	metadataId?: string;
	episodeId?: string;
	/** Settled, URL-backed search term. */
	q?: string;
	/** URL-backed page number; defaults to 1. */
	page?: number;
	enabled: boolean;
}

/**
 * Files attached to a title or to one episode from the server-paged list:
 * search and paging run in SQL, so the response is the requested page of
 * matches and the total count covers the whole query. The route search owns
 * `q` and `page`.
 */
export function useMediaFiles({ metadataId, episodeId, q = "", page = 1, enabled }: UseMediaFilesOptions) {
	const appliedSearchQuery = q.trim();
	const query = useQuery({
		queryKey: mediaKeys.listPage({ metadataId, episodeId, q: appliedSearchQuery, page }),
		queryFn: async () => {
			// The list row is the core row plus opt-in fragments: the card renders
			// the stream rows, so they are requested explicitly.
			const filter: MediaFileListQuery = { limit: MEDIA_FILES_PAGE_SIZE, page, include: ["streams"] };
			if (metadataId) filter.metadataId = metadataId;

			if (episodeId) filter.episodeId = episodeId;

			if (appliedSearchQuery) filter.q = appliedSearchQuery;

			return await reelvault.media.list(filter);
		},
		enabled: enabled && (Boolean(metadataId) || Boolean(episodeId)),
		// Keep the previous page only within the same title/episode scope: a route
		// change to another title must not show the old title's file cards.
		placeholderData: (previousData, previousQuery) => {
			const previousParams = previousQuery?.queryKey[2];
			const sameScope =
				typeof previousParams === "object" &&
				"metadataId" in previousParams &&
				previousParams.metadataId === metadataId &&
				"episodeId" in previousParams &&
				previousParams.episodeId === episodeId;

			return sameScope ? previousData : undefined;
		},
		staleTime: 300_000,
	});

	const files: MediaFileListItem[] = query.data?.data ?? [];
	const total = query.data?.total ?? 0;
	const totalPages = query.data?.totalPages ?? 0;

	const retry = () => {
		startTransition(async () => {
			await query.refetch();
		});
	};

	return {
		query,
		files,
		total,
		totalPages,
		retry,
	};
}
