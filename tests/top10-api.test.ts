import { describe, expect, mock, test } from "bun:test";
import { isTop10Window, parseTop10Response, TOP10_LIMIT, top10Api, top10Query } from "@/client/top10-api";
import { discoveryKeys } from "@/client/utils/query-keys";

const originalFetch = globalThis.fetch;

function metadata(id: string, title: string, type: "movie" | "tv_show" = "movie") {
	return {
		id,
		title,
		type,
		releaseDate: "2026-01-01",
		rating: { avgScore: 7.5, scores: [] },
		genres: [],
		images: [],
	};
}

function response(items: unknown[] = []) {
	return {
		window: "week",
		since: "2026-11-22T00:00:00.000Z",
		generatedAt: "2026-11-29T00:00:00.000Z",
		items,
	};
}

function item(rank: number, plays: number, id: string) {
	return { rank, plays, metadata: metadata(id, `Title ${id}`) };
}

describe("Top 10 API binding", () => {
	test("sends the window and limit, and only a type when asked for one", () => {
		expect(top10Query({ window: "week", limit: TOP10_LIMIT })).toEqual({ window: "week", limit: 10 });
		expect(top10Query({ window: "month", type: "tv_show", limit: 10 })).toEqual({ window: "month", type: "tv_show", limit: 10 });
		expect(isTop10Window("week")).toBe(true);
		expect(isTop10Window("year")).toBe(false);
	});

	test("each window has its own query key and never shares the discover view bucket", () => {
		expect(discoveryKeys.top10("week")).toEqual(["discover", "top10", "week"]);
		expect(discoveryKeys.top10("week")).not.toEqual(discoveryKeys.top10("month"));
		expect(discoveryKeys.top10("week")).not.toEqual(discoveryKeys.view());
	});

	test("accepts the server payload and keeps its order — no client ranking", () => {
		const items = [item(3, 12, "c"), item(1, 30, "a"), item(2, 20, "b")];

		expect(parseTop10Response(response(items)).items.map((entry) => entry.metadata.id)).toEqual(["c", "a", "b"]);
		expect(parseTop10Response(response([])).items).toEqual([]);
	});

	test("rejects malformed payloads at the boundary", () => {
		expect(() => parseTop10Response(null)).toThrow();
		expect(() => parseTop10Response({ ...response(), window: "year" })).toThrow();
		expect(() => parseTop10Response({ ...response(), items: {} })).toThrow();
		expect(() => parseTop10Response(response([{ rank: 0, plays: 1, metadata: metadata("a", "A") }]))).toThrow();
		expect(() => parseTop10Response(response([{ rank: 1, plays: -1, metadata: metadata("a", "A") }]))).toThrow();
		expect(() => parseTop10Response(response([{ rank: 1, plays: 2, metadata: { id: "a" } }]))).toThrow();
	});

	test("the local resource calls /v1/discover/top10 with the window query", async () => {
		const urls: string[] = [];
		globalThis.fetch = mock((input: string | URL | Request) => {
			urls.push(input instanceof Request ? input.url : String(input));

			return Promise.resolve(
				new Response(JSON.stringify(response([item(1, 4, "a")])), { headers: { "content-type": "application/json" } }),
			);
		}) as unknown as typeof fetch;

		try {
			const result = await top10Api.get({ window: "month", limit: TOP10_LIMIT });
			const url = new URL(urls[0] ?? "");

			expect(url.pathname).toBe("/v1/discover/top10");
			expect(url.searchParams.get("window")).toBe("month");
			expect(url.searchParams.get("limit")).toBe("10");
			expect(url.searchParams.has("type")).toBe(false);
			expect(result.items[0]?.plays).toBe(4);
		} finally {
			globalThis.fetch = originalFetch;
		}
	});
});
