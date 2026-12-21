import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

const metadataCalls: Array<{ imageTypes?: string; include?: string[]; genreIds?: string; keywordIds?: string }> = [];

await mockClientResource({
	genres: {
		get: () => Promise.resolve({ id: "g1", name: "Action" }),
	},
	keywords: {
		get: () => Promise.resolve({ id: "k1", name: "Time travel" }),
	},
	metadata: {
		list: (query: { imageTypes?: string; include?: string[]; genreIds?: string; keywordIds?: string }) => {
			metadataCalls.push(query);

			return Promise.resolve({ data: [], total: 0, page: 1, limit: 24, totalPages: 1 });
		},
	},
});

ensureDom();

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { useTaxonomyDetails } = await import("@/client/hooks/use-taxonomy-details");

afterEach(() => cleanup());
registerDomSuite(() => mock.restore());

beforeEach(() => {
	metadataCalls.length = 0;
});

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children);
}

describe("taxonomy titles", () => {
	test("genre and keyword card grids request posters only with the shared card includes", async () => {
		const genre = renderHook(() => useTaxonomyDetails("genre", "g1"), { wrapper });
		await waitFor(() => expect(genre.result.current.metadataQuery.data).toBeDefined());
		const keyword = renderHook(() => useTaxonomyDetails("keyword", "k1"), { wrapper });
		await waitFor(() => expect(keyword.result.current.metadataQuery.data).toBeDefined());

		expect(metadataCalls).toHaveLength(2);
		expect(metadataCalls[0]).toMatchObject({
			genreIds: "g1",
			include: ["state", "images", "genres", "rating"],
			imageTypes: "poster",
			page: 1,
			limit: 24,
		});
		expect(metadataCalls[1]).toMatchObject({
			keywordIds: "k1",
			include: ["state", "images", "genres", "rating"],
			imageTypes: "poster",
			page: 1,
			limit: 24,
		});
	});
});
