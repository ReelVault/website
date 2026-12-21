import { afterEach, describe, expect, mock, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";
import type { WatchlistPageSearch } from "@/types/search-params";

/**
 * The watchlist page asks the server for one page of the default list with filters and paging applied.
 * The page's count must be the envelope total, never the length of that one page.
 */

ensureDom();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");

interface WatchlistRequest {
	q?: string;
	type?: string;
	page?: number;
	limit?: number;
	fields?: string;
	include?: string[];
}

const requests: WatchlistRequest[] = [];
const serverPage = {
	data: [
		{
			id: "w1",
			metadataId: "m1",
			position: 1,
			status: "playable" as const,
			addedAt: "2026-01-02T00:00:00.000Z",
			metadata: { id: "m1", title: "Zulu", type: "movie" as const, releaseDate: "2026-01-01" },
		},
	],
	total: 137,
	page: 3,
	limit: 48,
	totalPages: 12,
	hasMore: false,
	hiddenCount: 0,
	counts: { movie: 100, tv_show: 37 },
};

await mockClientResource({
	playlists: {
		listDefaultItems: (query?: WatchlistRequest) => {
			requests.push(query ?? {});

			return Promise.resolve(serverPage);
		},
	},
});

const { useWatchlist } = await import("@/client/hooks/use-watchlist");

function Probe({ search }: { search: WatchlistPageSearch }) {
	const { watchlist, metadata } = useWatchlist(search);

	return <span data-testid="result">{`${watchlist.total ?? 0}:${watchlist.page}:${metadata.length}`}</span>;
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

registerDomSuite(() => {
	mock.restore();
});

describe("watchlist server query", () => {
	test("sends search, type, page and limit to one paginated request", async () => {
		const view = renderProbe({ q: "matrix", type: "movie", page: 3 });

		await waitFor(() => expect(view.getByTestId("result").textContent).toBe("137:3:1"));

		expect(requests).toHaveLength(1);
		expect(requests[0]).toMatchObject({
			q: "matrix",
			type: "movie",
			page: 3,
			limit: 48,
			include: ["metadata"],
		});
		expect(requests[0]?.fields).toContain("title");
	});

	test("defaults to page 1 and omits absent filters", async () => {
		const view = renderProbe({});

		await waitFor(() => expect(view.getByTestId("result").textContent).toBe("137:3:1"));

		expect(requests[0]).toMatchObject({ page: 1, limit: 48, include: ["metadata"] });
		expect(requests[0]?.q).toBeUndefined();
		expect(requests[0]?.type).toBeUndefined();
	});

	test("a sort in the URL does not change the request: the default list is playlist-ordered", async () => {
		const view = renderProbe({ sort: "title" });

		await waitFor(() => expect(view.getByTestId("result").textContent).toBe("137:3:1"));

		expect(requests).toHaveLength(1);
		expect(requests[0]).toMatchObject({ page: 1, limit: 48 });
		expect(requests[0]).not.toHaveProperty("sortBy");
		expect(requests[0]).not.toHaveProperty("sortOrder");
	});
});
