import { afterEach, describe, expect, mock, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * Season/series episode lists must read to the end: the server default page
 * (and any single client `limit`) silently truncates long seasons, which then
 * corrupts progress counts and the player drawer. The mock caps its page at
 * 2 rows whatever the client asks, so completeness proves the client pages.
 */

ensureDom();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");

interface EpisodeRow {
	id: string;
	seasonId: string;
	episodeNumber: number;
}

const EPISODES: EpisodeRow[] = [
	{ id: "e1", seasonId: "season-1", episodeNumber: 1 },
	{ id: "e2", seasonId: "season-1", episodeNumber: 2 },
	{ id: "e3", seasonId: "season-1", episodeNumber: 3 },
	{ id: "e4", seasonId: "season-1", episodeNumber: 4 },
	{ id: "e5", seasonId: "season-1", episodeNumber: 5 },
];

interface EpisodeRequest {
	page?: number;
	limit?: number;
	seasonId?: string;
	metadataId?: string;
	include?: string[];
}

const requests: EpisodeRequest[] = [];
const SERVER_PAGE_SIZE = 2;

await mockClientResource({
	episodes: {
		list: (query: EpisodeRequest) => {
			requests.push(query);

			const page = query.page ?? 1;
			const start = (page - 1) * SERVER_PAGE_SIZE;

			return Promise.resolve({
				data: EPISODES.slice(start, start + SERVER_PAGE_SIZE),
				total: EPISODES.length,
				page,
				limit: SERVER_PAGE_SIZE,
				totalPages: Math.ceil(EPISODES.length / SERVER_PAGE_SIZE),
				hasMore: start + SERVER_PAGE_SIZE < EPISODES.length,
			});
		},
	},
});

const { useEpisodes, useEpisodesIndex, useSeasonEpisodes } = await import("@/client/hooks/use-episodes");

function SeasonProbe({ seasonId }: { seasonId: string }) {
	const query = useSeasonEpisodes(seasonId);

	return <span data-testid="season">{(query.data?.data ?? []).map((episode) => episode.id).join(",")}</span>;
}

function DrawerProbe({ seasonId }: { seasonId: string }) {
	const query = useEpisodes(seasonId);

	return <span data-testid="drawer">{(query.data?.data ?? []).map((episode) => episode.id).join(",")}</span>;
}

function IndexProbe({ metadataId }: { metadataId: string }) {
	const query = useEpisodesIndex(metadataId);

	return <span data-testid="index">{(query.data?.data ?? []).map((episode) => episode.id).join(",")}</span>;
}

function mount(node: React.ReactNode) {
	return render(
		<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
			{node}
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

const ALL_IDS = "e1,e2,e3,e4,e5";

describe("episode lists read to the end", () => {
	test("details season episodes merge every page into one list", async () => {
		const view = mount(<SeasonProbe seasonId="season-1" />);

		await waitFor(() => expect(view.getByTestId("season").textContent).toBe(ALL_IDS));

		expect(requests.map((request) => request.page)).toEqual([1, 2, 3]);
		expect(requests.every((request) => request.limit === 500)).toBe(true);
		expect(requests.every((request) => request.include?.includes("mediaFiles"))).toBe(true);
	});

	test("drawer season episodes (useEpisodes without a page) merge every page", async () => {
		const view = mount(<DrawerProbe seasonId="season-1" />);

		await waitFor(() => expect(view.getByTestId("drawer").textContent).toBe(ALL_IDS));

		expect(requests.map((request) => request.page)).toEqual([1, 2, 3]);
		expect(requests.every((request) => request.include?.includes("mediaFiles"))).toBe(true);
	});

	test("whole-series episode index has no 500-row cap", async () => {
		const view = mount(<IndexProbe metadataId="show-1" />);

		await waitFor(() => expect(view.getByTestId("index").textContent).toBe(ALL_IDS));

		expect(requests.map((request) => request.page)).toEqual([1, 2, 3]);
		expect(requests.every((request) => request.metadataId === "show-1")).toBe(true);
	});
});
