import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The route loader prefetches the URL search's query, so a filtered deep link reuses it instead of firing a second list call. */

beforeAll(() => ensureDom());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const { adminKeys } = await import("@/client/utils/query-keys");
const { QueryClient } = await import("@tanstack/react-query");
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

	test("a per-user invalidation does not touch the user list, but the shared users root invalidates both", async () => {
		const queryClient = new QueryClient();
		// Worst case for the old shape: the list search text is exactly a user id.
		const listKey = adminKeys.users("user-1");
		const listKeyWithParams = adminKeys.users("user-1", { page: 1, limit: 25 });
		queryClient.setQueryData(listKey, { data: [] });
		queryClient.setQueryData(listKeyWithParams, { data: [] });
		queryClient.setQueryData(adminKeys.user("user-1"), { id: "user-1" });
		queryClient.setQueryData(adminKeys.userSessions("user-1"), { data: [] });

		await queryClient.invalidateQueries({ queryKey: adminKeys.userPrefix("user-1") });

		expect(queryClient.getQueryState(adminKeys.user("user-1"))?.isInvalidated).toBe(true);
		expect(queryClient.getQueryState(adminKeys.userSessions("user-1"))?.isInvalidated).toBe(true);
		expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(false);
		expect(queryClient.getQueryState(listKeyWithParams)?.isInvalidated).toBe(false);

		await queryClient.invalidateQueries({ queryKey: adminKeys.usersAll() });

		expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
		expect(queryClient.getQueryState(listKeyWithParams)?.isInvalidated).toBe(true);
	});
});
