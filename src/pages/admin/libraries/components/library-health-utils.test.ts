import { describe, expect, test } from "bun:test";

import type { LibraryHealth, LibraryPathHealth } from "@reelvault/sdk";

import {
	invalidLibraryPathCount,
	invalidLibraryPathIds,
	isInvalidLibraryPath,
	libraryHealthByLibraryId,
	libraryPathHealthById,
} from "@/pages/admin/libraries/components/library-health-utils";

/** Health data comes from getHealth(): helpers turn it into the counts and
 * per-path lookups used by the library list and the library editor. */

function path(pathId: string, exists: boolean, watchStatus: "watching" | "unwatchable"): LibraryPathHealth {
	return { pathId, path: `/media/${pathId}`, exists, isDirectory: true, watchStatus };
}

function health(libraryId: string, paths: LibraryPathHealth[]): LibraryHealth {
	return { libraryId, lastScanAt: null, paths };
}

describe("library path health helpers", () => {
	test("missing and unwatched paths are invalid; watched existing paths are not", () => {
		expect(isInvalidLibraryPath(path("missing", false, "watching"))).toBe(true);
		expect(isInvalidLibraryPath(path("unwatched", true, "unwatchable"))).toBe(true);
		expect(isInvalidLibraryPath(path("healthy", true, "watching"))).toBe(false);
	});

	test("counts and identifies only invalid paths", () => {
		const library = health("lib-1", [
			path("missing", false, "watching"),
			path("healthy", true, "watching"),
			path("unwatched", true, "unwatchable"),
		]);

		expect(invalidLibraryPathCount(library)).toBe(2);
		expect([...invalidLibraryPathIds(library)]).toEqual(["missing", "unwatched"]);
	});

	test("undefined health means no known problems", () => {
		expect(invalidLibraryPathCount(undefined)).toBe(0);
		expect([...invalidLibraryPathIds(undefined)]).toEqual([]);
		expect([...libraryPathHealthById(undefined)]).toEqual([]);
	});

	test("path lookup keeps each path state by id", () => {
		const missing = path("missing", false, "watching");
		const byId = libraryPathHealthById(health("lib-1", [missing]));

		expect(byId.get("missing")).toEqual(missing);
		expect(byId.has("healthy")).toBe(false);
	});

	test("library lookup keys health by library id", () => {
		const first = health("lib-1", []);
		const second = health("lib-2", []);
		const byId = libraryHealthByLibraryId([first, second]);

		expect(byId.get("lib-1")).toBe(first);
		expect(byId.get("lib-2")).toBe(second);
	});
});
