import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { WatchlistPageSearch } from "@/types/search-params";
import { withOverrides } from "./client-mock";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * The watchlist page asks the server for one page with filters, sort and paging applied.
 * The page's count must be the envelope total, never the length of that one page.
 */

ensureDom();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");

interface WatchlistRequest {
	q?: string;
	type?: string;
	sortBy?: string;
	sortOrder?: string;
	page?: number;
	limit?: number;
	fields?: string;
	hydrate?: boolean;
}

const requests: WatchlistRequest[] = [];
const serverPage = {
	data: [
		{
			id: "w1",
			metadataId: "m1",
			profileId: "p1",
			createdAt: new Date("2026-01-02T00:00:00Z"),
			updatedAt: new Date("2026-01-02T00:00:00Z"),
			metadata: { id: "m1", title: "Zulu", type: "movie", releaseDate: "2026-01-01" },
		},
	],
	total: 137,
	page: 3,
	limit: 48,
	totalPages: 12,
	hasMore: false,
};

const realClient = await import("@/client/client");

await mock.module("@/client/client", () => ({
	...realClient,
	reelvault: withOverrides(realClient.reelvault, {
		me: withOverrides(realClient.reelvault.me, {
			getWatchlist: (query: WatchlistRequest) => {
				requests.push(query);

				return Promise.resolve(serverPage);
			},
		}),
	}),
}));

const { useWatchlist } = await import("@/client/hooks/use-watchlist");

function Probe({ search }: { search: WatchlistPageSearch }) {
	const { watchlist, metadata } = useWatchlist(search);

	return <span data-testid="result">{`${watchlist.total}:${watchlist.page}:${metadata.length}`}</span>;
}

function renderProbe(search: WatchlistPageSearch) {
	return render(
		<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
			<Probe search={search} />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	requests.length = 0;
});

afterAll(async () => {
	// Let React's scheduler finish any work queued by the last assertions before
	// the browser-like globals disappear.
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("watchlist server query", () => {
	test("sends search, type, sort, page and limit to one paginated request", async () => {
		const view = renderProbe({ q: "matrix", type: "movie", sort: "updated", page: 3 });

		await waitFor(() => expect(view.getByTestId("result").textContent).toBe("137:3:1"));

		expect(requests).toHaveLength(1);
		expect(requests[0]).toMatchObject({
			q: "matrix",
			type: "movie",
			sortBy: "updatedAt",
			sortOrder: "desc",
			page: 3,
			limit: 48,
			hydrate: true,
		});
		expect(requests[0]?.fields).toContain("metadataId");
	});

	test("maps the default sort to createdAt and omits absent filters", async () => {
		const view = renderProbe({});

		await waitFor(() => expect(view.getByTestId("result").textContent).toBe("137:3:1"));

		expect(requests[0]).toMatchObject({ sortBy: "createdAt", sortOrder: "desc", page: 1, limit: 48, hydrate: true });
		expect(requests[0]?.q).toBeUndefined();
		expect(requests[0]?.type).toBeUndefined();
	});

	test("maps each sort option to its server sort key and direction", async () => {
		const expected = [
			{ sort: "added", sortBy: "createdAt", sortOrder: "desc" },
			{ sort: "updated", sortBy: "updatedAt", sortOrder: "desc" },
			{ sort: "title", sortBy: "title", sortOrder: "asc" },
			{ sort: "year", sortBy: "year", sortOrder: "desc" },
			{ sort: "releaseDate", sortBy: "releaseDate", sortOrder: "desc" },
		] as const;

		for (const { sort, sortBy, sortOrder } of expected) {
			const view = renderProbe({ sort });

			await waitFor(() => expect(view.getByTestId("result").textContent).toBe("137:3:1"));

			expect(requests).toHaveLength(1);
			expect(requests[0]).toMatchObject({ sortBy, sortOrder });
			cleanup();
			requests.length = 0;
		}
	});
});
