import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";

import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The page and the route loader derive the same first query from the validated URL search. */

beforeAll(() => ensureDom());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const { adminMetadataParamsFromSearch } = await import("@/pages/admin/metadata/_components/metadata-filter-bar.utils");
const { adminMetadataQueryOptions } = await import("@/client/hooks/use-admin-metadata");

describe("admin metadata search params", () => {
	test("a filtered deep link maps to the page's first query", () => {
		const params = adminMetadataParamsFromSearch({
			q: "anna",
			page: 2,
			filter: "with_media",
			type: "movie",
			sort: "title",
			yearFrom: 2001,
			yearTo: 2010,
			status: "active",
		});

		expect(params).toEqual({
			page: 2,
			searchText: "anna",
			mediaFilter: "with_media",
			typeFilter: "movie",
			sort: "title",
			browse: { yearFrom: 2001, yearTo: 2010, minMatchScore: undefined, startsWith: undefined, status: "active" },
			hasMediaFiles: true,
			isLowConfidence: false,
			isMissingTranslation: false,
		});

		const fromBuilder = adminMetadataQueryOptions({
			page: params.page,
			pageSize: 20,
			search: params.searchText,
			hasMediaFiles: params.hasMediaFiles,
			lowConfidence: params.isLowConfidence ? true : undefined,
			missingTranslation: params.isMissingTranslation ? true : undefined,
			type: params.typeFilter,
			sort: params.sort,
			...params.browse,
		});
		const fromPage = adminMetadataQueryOptions({
			page: 2,
			pageSize: 20,
			search: "anna",
			hasMediaFiles: true,
			type: "movie",
			sort: "title",
			yearFrom: 2001,
			yearTo: 2010,
			status: "active",
		});

		expect(fromBuilder.queryKey).toEqual(fromPage.queryKey);
	});

	test("an unknown filter, type and sort fall back to all / unfiltered / recent", () => {
		const params = adminMetadataParamsFromSearch({ filter: "bogus", type: "bogus", sort: "bogus" });

		expect(params.mediaFilter).toBe("all");
		expect(params.typeFilter).toBeUndefined();
		expect(params.sort).toBe("recent");
		expect(params.hasMediaFiles).toBeUndefined();
		expect(params.page).toBe(1);
		expect(params.searchText).toBe("");
	});

	test("the flagged filters map to their query flags", () => {
		expect(adminMetadataParamsFromSearch({ filter: "low_confidence" })).toMatchObject({
			isLowConfidence: true,
			isMissingTranslation: false,
			hasMediaFiles: undefined,
		});
		expect(adminMetadataParamsFromSearch({ filter: "missing_translation" })).toMatchObject({
			isMissingTranslation: true,
			isLowConfidence: false,
		});
		expect(adminMetadataParamsFromSearch({ filter: "without_media" }).hasMediaFiles).toBe(false);
	});
});
