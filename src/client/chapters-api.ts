import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import type { PlaybackViewResponse } from "@reelvault/sdk/common";
import { apiFetcher, getReelVaultApiUrl } from "./client";

/** Server-local chapter shape; the SDK playback contracts do not describe it yet. */
export interface MediaChapter {
	id: string;
	title: string | null;
	startSeconds: number;
	endSeconds: number;
	index: number;
}

export interface MediaChaptersResponse {
	chapters?: MediaChapter[];
}

/** The server also stamps the effective subtitle shift onto the view; older servers omit it. */
export type PlaybackViewWithChapters = PlaybackViewResponse &
	MediaChaptersResponse & {
		subtitleDelayMs?: number | undefined;
	};

/** The playback view is the same request as the SDK method, with the extra chapters field typed locally. */
class ChaptersResource extends BaseResource {
	playbackView(mediaFileId: string): Promise<PlaybackViewWithChapters> {
		return this._get<PlaybackViewWithChapters>(`/playback-sessions/view/${encodeURIComponent(mediaFileId)}`);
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

const resource = new ChaptersResource(config);

export const chaptersApi = {
	playbackView: (mediaFileId: string) => resource.playbackView(mediaFileId),
};
