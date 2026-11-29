import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { UniversalSearchRequest } from "@/client/utils/search-request";
import { withOverrides } from "./client-mock";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * The search page asks the server for one page with q, types and paging applied.
 * The cards must come from that page's envelope, never from a downloaded list.
 */

ensureDom();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");

const requests: UniversalSearchRequest[] = [];
const serverPage = {
	page: 3,
	limit: 24,
	total: 137,
	totalPages: 6,
	hasMore: true,
	data: [{ type: "movie" as const, id: "m1", title: "Zulu", year: 2026 }],
};

const realClient = await import("@/client/client");

await mock.module("@/client/client", () => ({
	...realClient,
	reelvault: withOverrides(realClient.reelvault, {
		search: withOverrides(realClient.reelvault.search, {
			get: (query: UniversalSearchRequest) => {
				requests.push(query);

				return Promise.resolve(serverPage);
			},
		}),
	}),
}));

const { useUniversalSearch } = await import("@/client/hooks/use-universal-search");
const { buildSearchRequest } = await import("@/client/utils/search-request");

function Probe({ q, types, page }: { q: string; types?: string; page: number }) {
	const search = useUniversalSearch(buildSearchRequest(q, types, page));

	return (
		<span data-testid="state">{`${search.results.length}:${search.page}:${search.total}:${search.totalPages}:${search.hasMore}`}</span>
	);
}

function mount(q: string, types: string | undefined, page: number) {
	return render(
		<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
			<Probe q={q} types={types} page={page} />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	requests.length = 0;
});

afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("universal server search", () => {
	test("sends the query, type filter, page, limit and fields in one request", async () => {
		const view = mount("matrix", "movie,tv_show", 3);

		await waitFor(() => expect(view.getByTestId("state").textContent).toBe("1:3:137:6:true"));

		expect(requests).toHaveLength(1);
		expect(requests[0]).toEqual({
			q: "matrix",
			types: "movie,tv_show",
			page: 3,
			limit: 24,
			fields: "type,id,title,subtitle,imagePath,year",
		});
	});

	test("requests a new page when paging changes and renders only that page's hits", async () => {
		const view = mount("matrix", undefined, 1);
		await waitFor(() => expect(requests).toHaveLength(1));
		expect(requests[0]?.page).toBe(1);

		view.rerender(
			<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
				<Probe q="matrix" page={2} />
			</QueryClientProvider>,
		);

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1]?.page).toBe(2);
		expect(view.getByTestId("state").textContent).toBe("1:3:137:6:true");
	});

	test("does not request short queries", async () => {
		mount("a", undefined, 1);

		await new Promise<void>((resolve) => {
			setTimeout(resolve, 0);
		});
		expect(requests).toEqual([]);
	});
});
