import type { DiscoverCard } from "@reelvault/sdk/client";
import { useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { mediaKeys } from "../utils/query-keys";

/** The playable file and the details page a discover card can link to. */
export interface DiscoverCardTarget {
	detailsId?: string | undefined;
	playableId?: string | undefined;
	isLoading: boolean;
}

/** Only the first file's identity is ever read — one projected row instead of the full relation list. */
const FIRST_FILE_FIELDS = "id,metadataId";

function useFirstMediaFile(metadataId: string | null | undefined, byEpisode: boolean, enabled: boolean) {
	return useQuery({
		queryKey: byEpisode ? mediaKeys.firstByEpisode(metadataId) : mediaKeys.firstByMetadata(metadataId),
		queryFn: async () => {
			if (!metadataId) return null;

			const res = await reelvault.media.getAll(
				byEpisode ? { episodeId: metadataId, fields: FIRST_FILE_FIELDS, limit: 1 } : { metadataId, fields: FIRST_FILE_FIELDS, limit: 1 },
			);

			return res.data[0] ?? null;
		},
		enabled: enabled && Boolean(metadataId),
		staleTime: 1000 * 60 * 10,
	});
}

/**
 * Upcoming cards carry a metadata id for movies and an episode id for shows.
 * A movie's details id is its own card id, so details-only callers
 * (`resolvePlayable: false`, e.g. UpcomingCard) fetch nothing for movies;
 * an available episode still needs one projected lookup for its series id.
 * Playable resolution (RandomPick) fetches the same single projected row.
 */
interface FirstFile {
	id: string;
	metadataId: string;
}

function resolveTarget(
	card: DiscoverCard | null | undefined,
	resolvePlayable: boolean,
	movieFile: FirstFile | null | undefined,
	episodeFile: FirstFile | null | undefined,
	movieLoading: boolean,
	episodeLoading: boolean,
): DiscoverCardTarget {
	if (!card) return { isLoading: false };

	const file = card.type === "movie" ? movieFile : episodeFile;

	return {
		detailsId: card.type === "movie" ? card.id : (file?.metadataId ?? undefined),
		playableId: resolvePlayable ? file?.id : undefined,
		isLoading: card.type === "movie" ? card.available && resolvePlayable && movieLoading : card.available && episodeLoading,
	};
}

export function useDiscoverCardTarget(card: DiscoverCard | null | undefined, options?: { resolvePlayable?: boolean }): DiscoverCardTarget {
	const resolvePlayable = options?.resolvePlayable ?? true;
	const isMovie = card?.type === "movie";
	const available = card?.available === true;
	const movies = useFirstMediaFile(isMovie ? card.id : null, false, available && resolvePlayable && isMovie);
	const episodes = useFirstMediaFile(card && !isMovie ? card.id : null, true, available && !isMovie);

	return resolveTarget(card, resolvePlayable, movies.data, episodes.data, movies.isLoading, episodes.isLoading);
}
