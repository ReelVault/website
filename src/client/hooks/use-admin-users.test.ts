import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The route loader prefetches the URL search's query, so a filtered deep link reuses it instead of firing a second list call. */

beforeAll(() => ensureDom());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const { adminUsersQueryOptions, adminUsersQueryOptionsFromSearch } = await import("@/client/hooks/use-admin-users");

describe("admin users loader params", () => {
	test("a filtered deep link builds the same key as the page's first query", () => {
		const fromSearch = adminUsersQueryOptionsFromSearch({ q: "anna", page: 2, role: "admin", status: "blocked" });
		const fromPage = adminUsersQueryOptions({ search: "anna", role: "admin", status: "blocked" }, 2);

		expect(fromSearch.queryKey).toEqual(fromPage.queryKey);
	});

	test("an empty search is the unfiltered first page", () => {
		expect(adminUsersQueryOptionsFromSearch({}).queryKey).toEqual(adminUsersQueryOptions({ search: "" }).queryKey);
	});
});
