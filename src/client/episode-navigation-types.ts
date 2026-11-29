import type { UpNextEntry, UpNextResponse } from "@reelvault/sdk/client";
import type { PlaybackSession } from "@reelvault/sdk/common";

/**
 * SDK gaps kept as derived view types only: `UpNextEntry.reason` is a loose
 * string, and the session-create response's `queue` is not in `PlaybackSession`.
 */
export type UpNextReason = "resume" | "unwatched" | "next_episode" | "rewatch";
export type UpNextEpisode = UpNextEntry & { reason: UpNextReason };
export type UpNextPage = Omit<UpNextResponse, "data"> & { data: UpNextEpisode[] };

export function isUpNextReason(value: string): value is UpNextReason {
	return value === "resume" || value === "unwatched" || value === "next_episode" || value === "rewatch";
}

export function isUpNextPage(value: UpNextResponse): value is UpNextPage {
	return value.data.every((entry) => isUpNextReason(entry.reason));
}

export interface SessionQueue {
	position: number;
	total: number;
}

export type PlaybackSessionWithQueue = PlaybackSession & { queue?: SessionQueue | undefined };

/** Next Up accepts 3–5 entries; the browser sends the limit and never reorders the result. */
export const UP_NEXT_LIMIT = 5;
