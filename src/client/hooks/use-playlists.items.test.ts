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
							metadata: { id: "movie-1", title: "Heat", state: { inDefaultList: true, status: "watched", progressPercent: 100 } },
						},
					],
				});
			},
		},
	},
}));

const { playlistItemsQueryOptions } = await import("@/client/hooks/use-playlists");
const { mePlaybackKeys } = await import("@/client/utils/query-keys");

beforeEach(() => {
	itemCalls.length = 0;
});

test("reads a playlist's items with their cards in one request without seeding per-card entries", async () => {
	const client = new QueryClient();
	const page = await client.query(playlistItemsQueryOptions("playlist-1"));

	// Card state rides the row (`include=state`) and seeds the shared title-state
	// entry at card mount — the fetch itself must not mint the batch entry for
	// rows whose cards may never mount.
	expect({
		calls: itemCalls,
		rowState: page.data[0]?.metadata?.state,
		titleStates: client.getQueryData(mePlaybackKeys.titleStates()),
	}).toMatchObject({
		calls: [["playlist-1", { limit: 500, include: ["metadata", "state"] }]],
		rowState: { inDefaultList: true, status: "watched", progressPercent: 100 },
		titleStates: undefined,
	});
});
