import type { MediaFileListItem, MediaFileListQuery } from "@reelvault/sdk";
import { useQuery } from "@tanstack/react-query";
import { startTransition, useState } from "react";
import { reelvault } from "@/client/client";
import { fetchAllPages } from "@/client/utils/query-helpers";
import { mediaKeys } from "@/client/utils/query-keys";

interface UseMediaFilesOptions {
	metadataId?: string;
	episodeId?: string;
	enabled: boolean;
}

/** Keeps a file when the query matches its name, path, edition, quality tag or source. */
function filterMediaFiles(files: MediaFileListItem[], searchQuery: string) {
	if (!searchQuery.trim()) return files;

	const queryLower = searchQuery.toLowerCase();

	return files.filter(
		(file) =>
			file.fileName.toLowerCase().includes(queryLower) ||
			file.filePath.toLowerCase().includes(queryLower) ||
			Boolean(file.edition?.toLowerCase().includes(queryLower)) ||
			Boolean(file.qualityTag?.toLowerCase().includes(queryLower)) ||
			Boolean(file.source?.toLowerCase().includes(queryLower)),
	);
}

/** Files attached to a title or to one episode, with the free-text filter shared by the dialog and the page. */
export function useMediaFiles({ metadataId, episodeId, enabled }: UseMediaFilesOptions) {
	const [searchQuery, setSearchQuery] = useState("");

	const query = useQuery({
		queryKey: mediaKeys.detailsModal({ metadataId, episodeId }),
		queryFn: async () => {
			// The count and the free-text search cover every file of the title or
			// episode, so a first page must never present itself as the full list.
			// The list row is the core row plus opt-in fragments: the card renders the
			// stream rows, so they are requested explicitly.
			const res = await fetchAllPages((page) => {
				const filter: MediaFileListQuery = { limit: 100, page, include: ["streams"] };
				if (metadataId) filter.metadataId = metadataId;

				if (episodeId) filter.episodeId = episodeId;

				return reelvault.media.getAll(filter);
			});

			return res.data;
		},
		enabled: enabled && (Boolean(metadataId) || Boolean(episodeId)),
		staleTime: 300_000,
	});

	const files: MediaFileListItem[] = query.data ?? [];
	const filteredFiles = filterMediaFiles(files, searchQuery);

	const retry = () => {
		startTransition(async () => {
			await query.refetch();
		});
	};

	return { query, files, filteredFiles, searchQuery, setSearchQuery, retry };
}
