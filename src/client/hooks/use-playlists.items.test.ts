import { beforeEach, expect, mock, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

const itemCalls: unknown[] = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		playlists: {
			listItems: (playlistId: string, query: unknown) => {
				itemCalls.push([playlistId, query]);

				return Promise.resolve({
					data: [
						{
							id: "item-1",
							metadataId: "movie-1",
							position: 0,
							status: "playable",
							addedAt: "2026-01-01T00:00:00.000Z",
							metadata: { id: "movie-1", title: "Heat", state: { inWatchlist: true, status: "watched", progressPercent: 100 } },
						},
					],
				});
			},
		},
	},
}));

const { playlistItemsQueryOptions } = await import("@/client/hooks/use-playlists");
const { mePlaybackKeys, watchlistKeys } = await import("@/client/utils/query-keys");

beforeEach(() => {
	itemCalls.length = 0;
});

test("reads a playlist's items with their cards in one request without seeding per-card entries", async () => {
	const client = new QueryClient();
	const page = await client.query(playlistItemsQueryOptions("playlist-1"));

	// Card state rides the row (`include=state`) and seeds each card hook at
	// mount via initialData — the fetch itself must not mint per-card entries
	// for rows whose cards may never mount.
	expect({
		calls: itemCalls,
		rowState: page.data[0]?.metadata?.state,
		watchStatus: client.getQueryData(mePlaybackKeys.watchStatus("movie-1")),
		watchlist: client.getQueryData(watchlistKeys.status("movie-1")),
	}).toMatchObject({
		calls: [["playlist-1", { limit: 500, include: ["metadata", "state"] }]],
		rowState: { inWatchlist: true, status: "watched", progressPercent: 100 },
		watchStatus: undefined,
		watchlist: undefined,
	});
});
