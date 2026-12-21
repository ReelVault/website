import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { QueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";

import { downloadListQuery } from "@/client/hooks/use-downloads";
import { metadataCardFields } from "@/client/utils/fields";
import { discoveryKeys, meRatingsKeys, metadataKeys, watchedHistoryKeys, watchlistKeys } from "@/client/utils/query-keys";
import { USER_NAV_ITEMS } from "@/pages/user/components/sidebar/user-sidebar-items";
import {
	MY_HUB_DOWNLOADS_LIMIT,
	MY_HUB_DOWNLOADS_PARAMS,
	MY_HUB_HISTORY_LIMIT,
	MY_HUB_TITLE_LIMIT,
	MY_HUB_UPCOMING_LIMIT,
	myHubDownloadsQueryKey,
	myHubHistoryQueryKey,
	myHubUpcomingParams,
	ratingsPreviewQuery,
	watchAgainQuery,
	watchAgainQueryOptions,
	watchlistPreviewQuery,
} from "@/pages/web/my/my-hub-queries";

const NOW = new Date("2026-11-29T12:00:00.000Z");
const ROOT = join(import.meta.dir, "..", "..", "..", "..");

describe("my hub route and navigation", () => {
	it("registers the lazy web route under the signed-in layout", () => {
		const route = readFileSync(join(ROOT, "src/routes/_web/my.tsx"), "utf8");

		expect(route).toContain('createFileRoute("/_web/my")');
		expect(route).toContain("lazyRouteComponent");
		expect(route).toContain("@/pages/web/my/my-page");
	});

	it("offers a visible user navigation entry and a profile-menu link", () => {
		const entry = USER_NAV_ITEMS.find((item) => item.href === "/my");

		expect(entry).toBeDefined();
		expect(entry?.label).toBe("My ReelVault");
		expect(entry?.routeId).toBe("my");

		const menu = readFileSync(join(ROOT, "src/components/navbar/use-profile-menu.ts"), "utf8");
		expect(menu).toContain('"/my"');
		expect(menu).toContain("m.navbar_my_reelvault()");
	});

	it("offers the downloads page as a server-driven sidebar entry", () => {
		const entry = USER_NAV_ITEMS.find((item) => item.href === "/downloads");

		expect(entry?.label).toBe("Downloads");
		expect(entry?.routeId).toBe("downloads");
		expect(entry?.icon).toBe(Download);
	});

	it("pins which sidebar entries are server-driven", () => {
		const routeIds = USER_NAV_ITEMS.map((item) => item.routeId).filter((id): id is string => id !== undefined);

		expect(routeIds).toEqual(["my", "history", "downloads", "remote", "settings"]);
	});
});

describe("my hub server query payloads", () => {
	it("asks the server for watched titles from the last 30 days, ranked by rating", () => {
		expect(watchAgainQuery(NOW)).toEqual({
			fields: metadataCardFields,
			lastWatchedTo: "2026-10-30T12:00:00.000Z",
			limit: MY_HUB_TITLE_LIMIT,
			sortBy: "rating",
			sortOrder: "desc",
			watchedStatus: "watched",
		});

		const params = watchAgainQuery(NOW);
		expect(metadataKeys.watchAgain(params)).toEqual(["metadata", "watch-again", params]);
		expect(metadataKeys.watchAgain(params)).not.toEqual(metadataKeys.popular(MY_HUB_TITLE_LIMIT));
	});

	it("watch again cards request posters only with the shared card includes", async () => {
		const originalFetch = globalThis.fetch;
		const urls: string[] = [];
		globalThis.fetch = Object.assign(
			(input: RequestInfo | URL) => {
				if (typeof input === "string") urls.push(input);
				else if (input instanceof URL) urls.push(input.href);
				else urls.push(input.url);

				return Promise.resolve(
					new Response(JSON.stringify({ data: [], total: 0, page: 1, limit: MY_HUB_TITLE_LIMIT, totalPages: 0 }), {
						status: 200,
						headers: { "content-type": "application/json" },
					}),
				);
			},
			{ preconnect: originalFetch.preconnect },
		);

		try {
			const options = watchAgainQueryOptions(NOW);
			const client = new QueryClient();
			await options.queryFn?.({ client, queryKey: options.queryKey, signal: new AbortController().signal, meta: undefined });
			const url = new URL(urls[0] ?? "");

			expect(url.searchParams.get("imageTypes")).toBe("poster");
			expect(url.searchParams.getAll("include")).toEqual(["state", "images", "genres", "rating"]);
		} finally {
			globalThis.fetch = originalFetch;
		}
	});

	it("asks for the first default-list page only, with metadata cards for posters", () => {
		expect(watchlistPreviewQuery()).toEqual({
			fields: metadataCardFields,
			limit: MY_HUB_TITLE_LIMIT,
			page: 1,
		});
		expect(watchlistKeys.items(watchlistPreviewQuery())).toEqual(["watchlist", "items", watchlistPreviewQuery()]);
	});

	it("asks for a small, server-sorted ratings page", () => {
		expect(ratingsPreviewQuery()).toEqual({ limit: MY_HUB_TITLE_LIMIT, page: 1, sortBy: "rating" });
		expect(meRatingsKeys.list(ratingsPreviewQuery())).toEqual(["me", "ratings", "list", ratingsPreviewQuery()]);
	});

	it("asks for a bounded upcoming window", () => {
		expect(myHubUpcomingParams(NOW)).toEqual({
			from: "2026-11-29",
			to: "2026-12-29",
			limit: MY_HUB_UPCOMING_LIMIT,
			page: 1,
		});
		expect(discoveryKeys.upcoming(myHubUpcomingParams(NOW))).toEqual(["discover", "upcoming", myHubUpcomingParams(NOW)]);
	});

	it("never downloads the full list: downloads and history carry a page limit", () => {
		expect(MY_HUB_DOWNLOADS_PARAMS).toMatchObject({ limit: MY_HUB_DOWNLOADS_LIMIT, page: 1 });
		expect(downloadListQuery(MY_HUB_DOWNLOADS_PARAMS)).toEqual({
			limit: MY_HUB_DOWNLOADS_LIMIT,
			page: 1,
			sortBy: "createdAt",
			sortOrder: "desc",
			include: ["display"],
		});
		expect(downloadListQuery(MY_HUB_DOWNLOADS_PARAMS).status).toBeUndefined();
		expect(myHubDownloadsQueryKey()).toEqual(["downloads", "list", MY_HUB_DOWNLOADS_PARAMS]);
		expect(myHubHistoryQueryKey()).toEqual(["watched-history", "list", MY_HUB_HISTORY_LIMIT]);
		expect(myHubHistoryQueryKey()).not.toEqual(watchedHistoryKeys.list(100));
	});
});
