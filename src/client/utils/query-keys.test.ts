import { describe, expect, it } from "bun:test";

import {
	adminKeys,
	downloadKeys,
	episodeKeys,
	mePlaybackKeys,
	metadataKeys,
	profileKeys,
	providersKeys,
	seasonKeys,
	viewerKeys,
	watchedHistoryKeys,
} from "@/client/utils/query-keys";

const isPrefix = (prefix: readonly unknown[], key: readonly unknown[]) => prefix.every((segment, index) => segment === key[index]);

describe("query key factories", () => {
	it("providersKeys.search distinguishes type/title/year", () => {
		expect(providersKeys.search("movie", { title: "Matrix", year: 1999 })).not.toEqual(
			providersKeys.search("tv_show", { title: "Matrix", year: 1999 }),
		);
		expect(providersKeys.search("movie", { title: "Matrix" })).not.toEqual(providersKeys.search("movie", { title: "Matrix", year: 1999 }));
		expect(providersKeys.search("movie", { title: "", providerId: "tmdb", externalId: "603" })).not.toEqual(
			providersKeys.search("movie", { title: "", providerId: "mal", externalId: "1" }),
		);
		expect(providersKeys.search("movie", { title: "", providerId: "mal", externalId: "1" })).not.toEqual(
			providersKeys.search("movie", { title: "", providerId: "mal", externalId: "2" }),
		);
	});

	it("admin worker keys share one canonical bucket (alias-free)", () => {
		expect(adminKeys.workers()).toEqual(["admin", "workers"]);
		expect(adminKeys.workerOperationJobs("op1")).toEqual(["admin", "worker-operation-jobs", "op1"]);
	});

	it("every admin per-user key nests under the per-user prefix, so one prefix invalidation refreshes them all", () => {
		expect(adminKeys.userPrefix("u1")).toEqual(["admin", "users", "u1"]);
		expect(adminKeys.user("u1")).toEqual(["admin", "users", "u1"]);
		expect(adminKeys.userSessions("u1")).toEqual(["admin", "users", "u1", "sessions"]);
		expect(adminKeys.userFull("u1")).toEqual(["admin", "users", "u1", "full"]);
		expect(profileKeys.adminUserProfiles("u1")).toEqual(["admin", "users", "u1", "profiles"]);
	});

	it("admin user list keys are disjoint from per-user keys, even when the search text equals a user id", () => {
		const params = { page: 1, limit: 25 };
		// The "list" discriminant separates the collection namespace from the
		// per-user namespace that shares the ["admin", "users"] root.
		expect(adminKeys.users("u1")).toEqual(["admin", "users", "list", "u1"]);
		expect(adminKeys.users("u1", params)).toEqual(["admin", "users", "list", "u1", params]);
		expect(adminKeys.users("u1")).not.toEqual(adminKeys.user("u1"));
		expect(adminKeys.users("u1")).not.toEqual(adminKeys.userSessions("u1"));
		expect(adminKeys.users("u1", params)).not.toEqual(adminKeys.userFull("u1"));

		// A per-user invalidation must never reach a list query (search == user id),
		// while the shared root still invalidates both namespaces.
		expect(isPrefix(adminKeys.userPrefix("u1"), adminKeys.users("u1"))).toBe(false);
		expect(isPrefix(adminKeys.userPrefix("u1"), adminKeys.users("u1", params))).toBe(false);
		expect(isPrefix(adminKeys.usersAll(), adminKeys.users("u1", params))).toBe(true);
		expect(isPrefix(adminKeys.usersAll(), adminKeys.user("u1"))).toBe(true);
		expect(isPrefix(adminKeys.usersAll(), adminKeys.userSessions("u1"))).toBe(true);
		expect(isPrefix(adminKeys.usersAll(), adminKeys.userFull("u1"))).toBe(true);
		expect(isPrefix(adminKeys.usersAll(), profileKeys.adminUserProfiles("u1"))).toBe(true);
	});

	it("admin collection-order key is distinct from the public collection key and sits under its per-collection prefix", () => {
		expect(metadataKeys.collectionOrder("c1", "title", "asc")).toEqual(["metadata", "collection-order", "c1", "title", "asc"]);
		expect(metadataKeys.collectionOrderAll("c1")).toEqual(["metadata", "collection-order", "c1"]);
		expect(metadataKeys.collection("c1", "title", "asc")).toEqual(["metadata", "collection", "c1", "title", "asc"]);
	});

	it("mePlaybackKeys suggestions and progress prefix factories match specific keys", () => {
		expect(mePlaybackKeys.suggestions("meta_123")).toEqual(["me", "playback", "suggestions", "meta_123"]);
		expect(mePlaybackKeys.suggestionsAll()).toEqual(["me", "playback", "suggestions"]);
		expect(mePlaybackKeys.progress("meta_123")).toEqual(["me", "playback", "progress", "meta_123"]);
		expect(mePlaybackKeys.progressAll()).toEqual(["me", "playback", "progress"]);
		// Card profile state lives in ONE entry nested under progressAll, so a
		// progress invalidation refetches every card's state with one request.
		expect(mePlaybackKeys.titleStates()).toEqual(["me", "playback", "progress", "title-state"]);
		expect(mePlaybackKeys.continueWatching()).toEqual(["me", "playback", "continue-watching"]);
	});

	it("downloadKeys factories produce expected keys", () => {
		expect(downloadKeys.all).toEqual(["downloads"]);
		// `list()` was an exact alias of `listAll()`; only the latter remains.
		expect(downloadKeys.listAll()).toEqual(["downloads", "list"]);
		expect(downloadKeys.status("job-1")).toEqual(["downloads", "status", "job-1"]);
		expect(downloadKeys.adminJobs()).toEqual(["downloads", "admin", "jobs"]);
	});

	it("episodeKeys factories produce expected keys with and without params", () => {
		expect(episodeKeys.all).toEqual(["episodes"]);
		expect(episodeKeys.bySeason("s1")).toEqual(["episodes", "s1"]);
		expect(episodeKeys.bySeason("s1", { page: 2, limit: 20 })).toEqual(["episodes", "s1", { page: 2, limit: 20 }]);
		expect(episodeKeys.byMetadata("m1")).toEqual(["episodes", "metadata", "m1"]);
		expect(episodeKeys.byMetadata("m1", 50)).toEqual(["episodes", "metadata", "m1", 50]);
	});

	it("seasonKeys.byMetadata keeps the plain shape and distinguishes the progress variant", () => {
		expect(seasonKeys.byMetadata("m1")).toEqual(["seasons", "m1"]);
		expect(seasonKeys.byMetadata("m1", false)).toEqual(["seasons", "m1"]);
		expect(seasonKeys.byMetadata("m1", true)).toEqual(["seasons", "progress", "m1"]);
		expect(seasonKeys.byMetadata("m1", true)).not.toEqual(seasonKeys.byMetadata("m1"));
	});

	it("seasonKeys.progressAll is the prefix of every progress variant (and of no plain read)", () => {
		expect(seasonKeys.progressAll()).toEqual(["seasons", "progress"]);
		expect(seasonKeys.byMetadata("m1", true).slice(0, seasonKeys.progressAll().length)).toEqual([...seasonKeys.progressAll()]);
		expect(seasonKeys.byMetadata("m1").slice(0, seasonKeys.progressAll().length)).not.toEqual([...seasonKeys.progressAll()]);
	});

	it("watchedHistoryKeys isolate the history list from insights/wrapped", () => {
		expect(watchedHistoryKeys.list(100)).toEqual(["watched-history", "list", 100]);
		expect(watchedHistoryKeys.listAll()).toEqual(["watched-history", "list"]);
		expect(watchedHistoryKeys.insights("30d")).toEqual(["watched-history", "insights", "30d"]);
		expect(watchedHistoryKeys.wrapped(2026)).toEqual(["watched-history", "wrapped", 2026]);
		// The list payload key must not collide with the shared root insights/wrapped hang off.
		expect(watchedHistoryKeys.list(100)).not.toEqual(watchedHistoryKeys.all);
	});

	it("viewerKeys expose one entry per slice and no composite viewer entry", () => {
		// The shell composes the slices; a second `viewer` entry would duplicate
		// every fact and force writers to invalidate both layers.
		expect(Object.keys(viewerKeys).toSorted()).toEqual(["all", "announcement", "navigation", "permissions", "server", "setup"]);
		expect(viewerKeys.all).toEqual(["viewer"]);
		expect(viewerKeys.permissions()).toEqual(["viewer", "permissions"]);
		expect(viewerKeys.navigation()).toEqual(["viewer", "navigation"]);
	});
});
