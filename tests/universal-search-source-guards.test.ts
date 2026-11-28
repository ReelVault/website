import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

/** Search filtering, ranking and paging belong to `/search`, not to a downloaded result list. */
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const hook = read("../src/client/hooks/use-universal-search.ts");
const pageHook = read("../src/pages/web/search/use-search-page.ts");
const page = read("../src/pages/web/search/search-page.tsx");
const results = read("../src/pages/web/search/components/search-results.tsx");

describe("universal search query ownership", () => {
	test("the hook calls the universal SDK endpoint with a factory key", () => {
		expect(hook).toContain("reelvault.search.get(request)");
		expect(hook).toContain("searchKeys.universal(request)");
		expect(hook).not.toContain("searchGlobal");
		expect(hook).not.toContain("queryKey: [");
	});

	test("the page no longer uses the legacy global metadata search", () => {
		expect(page).not.toContain("useGlobalMetadataSearch");
		expect(pageHook).not.toContain("useGlobalMetadataSearch");
		expect(results).not.toContain("useMetadataCards");
	});

	test("the results render one server page without local slicing or re-fetching", () => {
		expect(results).not.toContain(".slice(");
		expect(results).not.toContain(".filter(");
		expect(results).not.toContain("fetch(");
		expect(results).not.toContain("MAX_PAGES");
		expect(pageHook).not.toContain("MAX_PAGES");
	});

	test("the 500 ms debounce and page resets on query/type changes are in the URL hook", () => {
		expect(pageHook).toContain("delay: 500");
		expect(pageHook.match(/page: undefined/g)?.length).toBe(2);
		expect(pageHook).toContain("buildSearchRequest(debouncedQ, search.types, page)");
	});
});
