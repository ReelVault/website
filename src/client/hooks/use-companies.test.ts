import { beforeEach, expect, mock, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

const companyCalls: unknown[] = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		companies: {
			getAll: (query: { cursor?: string }) => {
				companyCalls.push(query);

				return Promise.resolve(
					query.cursor === undefined
						? { data: [{ id: "c-1" }, { id: "c-2" }], total: 3, nextCursor: "cursor-after-c-2" }
						: { data: [{ id: "c-3" }], total: 3 },
				);
			},
		},
	},
}));

const { companiesListQueryOptions } = await import("@/client/hooks/use-companies");

beforeEach(() => {
	companyCalls.length = 0;
});

test("reads every company by following the cursor of each page, in name order", async () => {
	const client = new QueryClient();
	const options = companiesListQueryOptions();
	await client.infiniteQuery({ ...options, pages: 2 });

	const data = client.getQueryData(options.queryKey);

	expect({ ids: data?.pages.flatMap((page) => page.data.map((company) => company.id)), calls: companyCalls }).toMatchObject({
		ids: ["c-1", "c-2", "c-3"],
		calls: [
			{ sortBy: "name", limit: 100 },
			{ sortBy: "name", cursor: "cursor-after-c-2" },
		],
	});
});
