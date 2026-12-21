import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The page and the route loader resolve the same validated search to the same query params. */

beforeAll(() => ensureDom());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

overwriteGetLocale(() => "en");

const { adminMediaFilesParamsFromSearch, resolveSort } = await import("@/pages/admin/media/components/media-search-sort-bar.utils");

describe("admin media search params", () => {
	test("resolveSort maps every offered pair to its sort fields", () => {
		expect(resolveSort("updatedAt:desc")).toEqual({ sortBy: "updatedAt", sortOrder: "desc" });
		expect(resolveSort("createdAt:desc")).toEqual({ sortBy: "createdAt", sortOrder: "desc" });
		expect(resolveSort("fileName:asc")).toEqual({ sortBy: "fileName", sortOrder: "asc" });
		expect(resolveSort("size:desc")).toEqual({ sortBy: "size", sortOrder: "desc" });
		expect(resolveSort("size:asc")).toEqual({ sortBy: "size", sortOrder: "asc" });
	});

	test("a filtered deep link maps q, page, library and sort", () => {
		expect(adminMediaFilesParamsFromSearch({ q: "anna", sort: "size:asc", page: 2, libraryId: "lib-1" })).toEqual({
			page: 2,
			limit: 20,
			fileName: "anna",
			libraryId: "lib-1",
			sortBy: "size",
			sortOrder: "asc",
			sortOption: "size:asc",
		});
	});

	test("an unknown sort and an empty query fall back to the defaults", () => {
		expect(adminMediaFilesParamsFromSearch({ sort: "bogus" })).toEqual({
			page: 1,
			limit: 20,
			fileName: undefined,
			libraryId: undefined,
			sortBy: "updatedAt",
			sortOrder: "desc",
			sortOption: "updatedAt:desc",
		});
	});
});
