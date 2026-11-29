import type { DiscoverCard } from "@reelvault/sdk/client";
import { useMediaFilesByEpisode, useMediaFilesByMetadata } from "./use-media";

/** The playable file and the details page a discover card can link to. */
export interface DiscoverCardTarget {
	detailsId?: string | undefined;
	playableId?: string | undefined;
	isLoading: boolean;
}

/**
 * Upcoming cards carry a metadata id for movies and an episode id for shows.
 * Both link targets are resolved through the server's media-file list; the
 * browser never guesses a file id from the card id.
 */
export function useDiscoverCardTarget(card: DiscoverCard | null | undefined): DiscoverCardTarget {
	const isMovie = card?.type === "movie";
	const shouldResolve = card?.available === true;
	const movies = useMediaFilesByMetadata(isMovie ? card.id : null, { enabled: shouldResolve && isMovie });
	const episodes = useMediaFilesByEpisode(!isMovie && card !== null && card !== undefined ? card.id : null, {
		enabled: shouldResolve && !isMovie,
	});
	const files = (isMovie ? movies.data : episodes.data) ?? [];
	const file = files[0];
	let detailsId: string | undefined;
	if (card !== null && card !== undefined) {
		detailsId = isMovie ? card.id : file?.metadataId;
	}

	return {
		detailsId,
		playableId: file?.id,
		isLoading: shouldResolve && (isMovie ? movies.isLoading : episodes.isLoading),
	};
}
