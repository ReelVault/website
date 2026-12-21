import { beforeEach, expect, mock, test } from "bun:test";

import { QueryClient } from "@tanstack/react-query";

/**
 * The detail page must hold every visible item: reordering names each one, and
 * the default list has no item cap, so a single 500-row page silently truncates
 * it. The mock pages like the server (offset `page`/`limit`, `total`/`totalPages`/
 * `hasMore` envelope) over whatever rows the test installs.
 */

interface ItemRow {
	id: string;
	metadataId: string;
	position: number;
	status: string;
	addedAt: string;
	metadata?: { id: string; title: string; state: { inDefaultList: boolean; status: string; progressPercent: number } };
}

const itemCalls: unknown[] = [];
let rows: ItemRow[] = [];
let failOnPage: number | null = null;
let reportedTotal: number | null = null;

await mock.module("@/client/client", () => ({
	reelvault: {
		playlists: {
			listItems: (playlistId: string, query: { page?: number; limit?: number }) => {
				itemCalls.push([playlistId, query]);

				const page = query.page ?? 1;
				if (page === failOnPage) return Promise.reject(new Error(`offline page ${page}`));

				const limit = query.limit ?? 500;
				const total = reportedTotal ?? rows.length;
				const totalPages = total > 0 ? Math.ceil(total / limit) : 0;
				const start = (page - 1) * limit;

				return Promise.resolve({
					data: rows.slice(start, start + limit),
					page,
					limit,
					total,
					totalPages,
					hasMore: page < totalPages,
					hiddenCount: 0,
					counts: { movie: total, tv_show: 0 },
				});
			},
		},
	},
}));

const { playlistItemsQueryOptions } = await import("@/client/hooks/use-playlists");
const { mePlaybackKeys } = await import("@/client/utils/query-keys");

function makeRows(count: number): ItemRow[] {
	return Array.from({ length: count }, (_, index) => ({
		id: `item-${index + 1}`,
		metadataId: `movie-${index + 1}`,
		position: index,
		status: "playable",
		addedAt: "2026-01-01T00:00:00.000Z",
	}));
}

function pagingClient() {
	return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

beforeEach(() => {
	itemCalls.length = 0;
	rows = [];
	failOnPage = null;
	reportedTotal = null;
});

test("reads a playlist's items with their cards in one request without seeding per-card entries", async () => {
	rows = [
		{
			id: "item-1",
			metadataId: "movie-1",
			position: 0,
			status: "playable",
			addedAt: "2026-01-01T00:00:00.000Z",
			metadata: { id: "movie-1", title: "Heat", state: { inDefaultList: true, status: "watched", progressPercent: 100 } },
		},
	];
	const client = pagingClient();
	const page = await client.query(playlistItemsQueryOptions("playlist-1"));

	// Card state rides the row (`include=state`) and seeds the shared title-state
	// entry at card mount — the fetch itself must not mint the batch entry for
	// rows whose cards may never mount.
	expect({
		calls: itemCalls,
		rowState: page.data[0]?.metadata?.state,
		titleStates: client.getQueryData(mePlaybackKeys.titleStates()),
	}).toMatchObject({
		calls: [["playlist-1", { page: 1, limit: 500, include: ["metadata", "state"] }]],
		rowState: { inDefaultList: true, status: "watched", progressPercent: 100 },
		titleStates: undefined,
	});
});

test("merges every page of a list longer than one page, in order", async () => {
	rows = makeRows(501);
	const client = pagingClient();
	const page = await client.query(playlistItemsQueryOptions("playlist-1"));

	expect(page.data.map((item) => item.id)).toEqual(rows.map((row) => row.id));
	expect(page.total).toBe(501);
	expect(page.hasMore).toBe(false);
	expect(itemCalls.map((call) => (call as [string, { page: number }])[1].page)).toEqual([1, 2]);
});

test("a failed later page rejects the read instead of returning a partial list", async () => {
	rows = makeRows(501);
	failOnPage = 2;
	const client = pagingClient();

	let error: unknown;
	try {
		await client.query(playlistItemsQueryOptions("playlist-1"));
	} catch (caught) {
		error = caught;
	}

	expect(error instanceof Error ? error.message : undefined).toBe("offline page 2");
	expect(client.getQueryData(playlistItemsQueryOptions("playlist-1").queryKey)).toBeUndefined();
});

test("a page set that does not add up to the reported total rejects the read", async () => {
	rows = makeRows(501);
	reportedTotal = 999;
	const client = pagingClient();

	let error: unknown;
	try {
		await client.query(playlistItemsQueryOptions("playlist-1"));
	} catch (caught) {
		error = caught;
	}

	expect(error instanceof Error ? error.message : undefined).toBe("Playlist items changed while paging");
});
