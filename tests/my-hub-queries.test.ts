import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { downloadListQuery } from "@/client/downloads-api";
import { metadataCardFields, watchlistFields } from "@/client/utils/fields";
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
	watchlistPreviewQuery,
} from "@/pages/web/my/my-hub-queries";

const NOW = new Date("2026-11-29T12:00:00.000Z");
const ROOT = join(import.meta.dir, "..");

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
		// The server's `my` route id arrives in a parallel branch. An unmapped
		// entry stays visible instead of being hidden by today's navigation list.
		expect(entry?.routeId).toBeUndefined();

		const menu = readFileSync(join(ROOT, "src/components/navbar/use-profile-menu.ts"), "utf8");
		expect(menu).toContain('"/my"');
		expect(menu).toContain("m.navbar_my_reelvault()");
	});

	it("keeps server-driven navigation filtering intact", () => {
		const navigation = { admin: [], user: ["home", "watchlist"], hidden: ["collections"], pluginPages: [] };
		const visible = (routeId?: string) =>
			routeId === undefined || (navigation.user.includes(routeId) && !navigation.hidden.includes(routeId));

		expect(visible(USER_NAV_ITEMS.find((item) => item.href === "/my")?.routeId)).toBe(true);
		expect(visible("watchlist")).toBe(true);
		expect(visible("collections")).toBe(false);
		expect(visible("history")).toBe(false);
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

	it("asks for the first watchlist page only, hydrated for poster cards", () => {
		expect(watchlistPreviewQuery()).toEqual({
			fields: watchlistFields,
			hydrate: true,
			limit: MY_HUB_TITLE_LIMIT,
			page: 1,
			sortBy: "createdAt",
			sortOrder: "desc",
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
		});
		expect(downloadListQuery(MY_HUB_DOWNLOADS_PARAMS).status).toBeUndefined();
		expect(myHubDownloadsQueryKey()).toEqual(["downloads", "list", MY_HUB_DOWNLOADS_PARAMS]);
		expect(myHubHistoryQueryKey()).toEqual(["watched-history", "list", MY_HUB_HISTORY_LIMIT]);
		expect(myHubHistoryQueryKey()).not.toEqual(watchedHistoryKeys.list(100));
	});
});
