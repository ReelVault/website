import type { MediaFileListItem, MediaFileListQuery } from "@reelvault/sdk";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { startTransition, useState } from "react";
import { reelvault } from "@/client/client";
import { mediaKeys } from "@/client/utils/query-keys";
import { useDebounce } from "@/hooks/use-debounce";

const PAGE_SIZE = 100;

interface UseMediaFilesOptions {
	metadataId?: string;
	episodeId?: string;
	enabled: boolean;
}

/**
 * Files attached to a title or to one episode, with the free-text filter shared
 * by the dialog and the page. Search and paging run in SQL: the response is the
 * requested page of matches and the total count covers the whole query.
 */
export function useMediaFiles({ metadataId, episodeId, enabled }: UseMediaFilesOptions) {
	const [searchQuery, setSearchQuery] = useState("");
	const appliedSearchQuery = useDebounce({ value: searchQuery.trim(), delay: 300 });
	const [pageState, setPageState] = useState({ query: appliedSearchQuery, page: 1 });

	// A new search term starts a new result set whose first page is page 1 —
	// adjusting state during render applies it in the same pass as the term.
	if (pageState.query !== appliedSearchQuery) {
		setPageState({ query: appliedSearchQuery, page: 1 });
	}

	const page = pageState.query === appliedSearchQuery ? pageState.page : 1;
	const setPage = (next: number) => setPageState({ query: appliedSearchQuery, page: next });

	const query = useQuery({
		queryKey: mediaKeys.detailsModal({ metadataId, episodeId, q: appliedSearchQuery, page }),
		queryFn: async () => {
			// The list row is the core row plus opt-in fragments: the card renders
			// the stream rows, so they are requested explicitly.
			const filter: MediaFileListQuery = { limit: PAGE_SIZE, page, include: ["streams"] };
			if (metadataId) filter.metadataId = metadataId;

			if (episodeId) filter.episodeId = episodeId;

			if (appliedSearchQuery) filter.q = appliedSearchQuery;

			return await reelvault.media.list(filter);
		},
		enabled: enabled && (Boolean(metadataId) || Boolean(episodeId)),
		placeholderData: keepPreviousData,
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
		page,
		setPage,
		searchQuery,
		setSearchQuery,
		appliedSearchQuery,
		retry,
	};
}
