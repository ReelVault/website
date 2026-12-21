import { afterEach, beforeEach, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

const companyCalls: unknown[] = [];
const metadataCalls: Array<{ imageTypes?: string; include?: string[]; companyIds?: string }> = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		companies: {
			get: () => Promise.resolve({ id: "c-1", name: "Studio", updatedAt: "2026-01-01T00:00:00.000Z" }),
			list: (query: { cursor?: string }) => {
				companyCalls.push(query);

				return Promise.resolve(
					query.cursor === undefined
						? { data: [{ id: "c-1" }, { id: "c-2" }], total: 3, nextCursor: "cursor-after-c-2" }
						: { data: [{ id: "c-3" }], total: 3 },
				);
			},
		},
		metadata: {
			list: (query: { imageTypes?: string; include?: string[]; companyIds?: string }) => {
				metadataCalls.push(query);

				return Promise.resolve({ data: [], total: 0, page: 1, limit: 24, totalPages: 1 });
			},
		},
	},
}));

ensureDom();

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { companiesListQueryOptions, useCompanyDetails } = await import("@/client/hooks/use-companies");

afterEach(() => cleanup());
registerDomSuite(() => mock.restore());

beforeEach(() => {
	companyCalls.length = 0;
	metadataCalls.length = 0;
});

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children);
}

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

test("studio title cards request posters only with the shared card includes", async () => {
	const { result } = renderHook(() => useCompanyDetails("c-1"), { wrapper });
	await waitFor(() => expect(result.current.metadataQuery.data).toBeDefined());

	expect(metadataCalls).toHaveLength(1);
	expect(metadataCalls[0]).toMatchObject({
		companyIds: "c-1",
		include: ["state", "images", "genres", "rating"],
		imageTypes: "poster",
		page: 1,
		limit: 24,
	});
});
