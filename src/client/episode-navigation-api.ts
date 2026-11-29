import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import type { CreatePlaybackSession, PlaybackSession } from "@reelvault/sdk/common";
import { apiFetcher, getReelVaultApiUrl } from "./client";

/** A server-owned episode row shared by the queue, the neighbors and the series progress. */
export interface EpisodeSummary {
	episodeId: string;
	mediaFileId: string | null;
	title: string | null;
	seasonNumber: number;
	episodeNumber: number;
	available: boolean;
	resumePositionSeconds: number | null;
}

export type UpNextReason = "resume" | "unwatched" | "next_episode" | "rewatch";

export interface UpNextEpisode extends EpisodeSummary {
	reason: UpNextReason;
}

export interface UpNextResponse {
	data: UpNextEpisode[];
}

export interface EpisodeNeighborsResponse {
	metadataId: string;
	episodeId: string;
	previous: EpisodeSummary | null;
	next: EpisodeSummary | null;
}

export interface SeriesProgressResponse {
	metadataId: string;
	watched: number;
	total: number;
	percent: number;
	nextEpisode: EpisodeSummary | null;
	lastWatchedEpisode: EpisodeSummary | null;
}

/** The server's session-create response carries the queue position alongside the session. */
export interface SessionQueue {
	position: number;
	total: number;
}

export type PlaybackSessionWithQueue = PlaybackSession & { queue: SessionQueue };

/** Next Up accepts 3–5 entries; the browser sends the limit and never reorders the result. */
export const UP_NEXT_LIMIT = 5;

/**
 * These endpoints have no SDK client method yet (and session-create's SDK type
 * predates the queue field), so only the thin resource bindings are local.
 */
class EpisodeNavigationResource extends BaseResource {
	upNext(metadataId: string, limit: number): Promise<UpNextResponse> {
		return this._get<UpNextResponse>(`/metadata/${encodeURIComponent(metadataId)}/up-next`, { query: { limit }, skipCache: true });
	}

	neighbors(metadataId: string, episodeId: string): Promise<EpisodeNeighborsResponse> {
		return this._get<EpisodeNeighborsResponse>(
			`/metadata/${encodeURIComponent(metadataId)}/episodes/${encodeURIComponent(episodeId)}/neighbors`,
			{ skipCache: true },
		);
	}

	progress(metadataId: string): Promise<SeriesProgressResponse> {
		return this._get<SeriesProgressResponse>(`/metadata/${encodeURIComponent(metadataId)}/progress`, { skipCache: true });
	}

	createSession(body: CreatePlaybackSession, idempotencyKey: string): Promise<PlaybackSessionWithQueue> {
		return this._post<PlaybackSessionWithQueue>("/playback-sessions", {
			body,
			headers: { "Idempotency-Key": idempotencyKey },
		});
	}
}

const config: ResourceConfig = {
	baseUrl: () => getReelVaultApiUrl(),
	credentials: "include",
	fetcher: apiFetcher,
	maxRetries: 1,
	defaultHeaders: {},
	requestInterceptors: [],
	responseInterceptors: [],
	enableRetry: true,
	timeout: 30_000,
};

const resource = new EpisodeNavigationResource(config);

export const episodeNavigationApi = {
	upNext: (metadataId: string, limit: number = UP_NEXT_LIMIT) => resource.upNext(metadataId, limit),
	neighbors: (metadataId: string, episodeId: string) => resource.neighbors(metadataId, episodeId),
	progress: (metadataId: string) => resource.progress(metadataId),
	createSession: (body: CreatePlaybackSession, idempotencyKey: string) => resource.createSession(body, idempotencyKey),
};
