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

test("reads a playlist's items with their cards in one request and seeds each card's watch state", async () => {
	const client = new QueryClient();
	await client.query(playlistItemsQueryOptions("playlist-1"));

	expect({
		calls: itemCalls,
		watchStatus: client.getQueryData(mePlaybackKeys.watchStatus("movie-1")),
		watchlist: client.getQueryData(watchlistKeys.status("movie-1")),
	}).toMatchObject({
		calls: [["playlist-1", { limit: 500, include: "metadata,state" }]],
		watchStatus: { status: "watched", progressPercent: 100 },
		watchlist: { inWatchlist: true },
	});
});
