import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * Every poster on a grid asks for its own watch status, but the cards that mount together must
 * share ONE `GET /metadata?include=state` request, and each card must read its own row of the reply.
 */

ensureDom();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");
const { useWatchStatus } = await import("@/client/hooks/use-watch-status");

const requests: string[][] = [];
const originalGetAll = reelvault.metadata.getAll.bind(reelvault.metadata);

reelvault.metadata.getAll = ((query?: { metadataIds?: string }) => {
	requests.push((query?.metadataIds ?? "").split(","));

	return Promise.resolve({
		data: [
			{ id: "title-0", state: { inDefaultList: false, status: "watched", progressPercent: null } },
			{ id: "title-1", state: { inDefaultList: false, status: "in_progress", progressPercent: 40 } },
		],
		page: 1,
		limit: 500,
		total: 2,
		totalPages: 1,
		hasMore: false,
	});
}) as typeof reelvault.metadata.getAll;

function Card({
	metadataId,
	state,
}: {
	metadataId: string;
	state?: { inDefaultList: boolean; status: "unwatched" | "in_progress" | "watched"; progressPercent: number | null };
}) {
	const { status, progressPercent } = useWatchStatus(metadataId, state);

	return <li data-testid={metadataId}>{`${status}:${progressPercent ?? "none"}`}</li>;
}

const TITLE_IDS = Array.from({ length: 60 }, (_, index) => `title-${index}`);

afterEach(() => {
	cleanup();
	requests.length = 0;
});

afterAll(() => {
	reelvault.metadata.getAll = originalGetAll;
});
registerDomSuite();

describe("poster watch status", () => {
	test("sixty cards that mount together load their status with one request", async () => {
		const client = new QueryClient();
		const view = render(
			<QueryClientProvider client={client}>
				<ul>
					{TITLE_IDS.map((metadataId) => (
						<Card key={metadataId} metadataId={metadataId} />
					))}
				</ul>
			</QueryClientProvider>,
		);

		await waitFor(() => expect(view.getByTestId("title-0").textContent).toBe("watched:none"));

		expect(requests).toEqual([TITLE_IDS]);
		expect(view.getByTestId("title-1").textContent).toBe("in_progress:40");
		expect(view.getByTestId("title-2").textContent).toBe("unwatched:none");
		// All sixty cards read the ONE shared batch entry, not one entry per card.
		expect(client.getQueryCache().getAll()).toHaveLength(1);
		expect(client.getQueryCache().getAll()[0]?.queryKey).toEqual(["me", "playback", "progress", "title-state"]);
	});

	test("a row-carried state seeds the first mount without any request", async () => {
		const view = render(
			<QueryClientProvider client={new QueryClient()}>
				<ul>
					<Card metadataId="title-0" state={{ inDefaultList: false, status: "watched", progressPercent: null }} />
				</ul>
			</QueryClientProvider>,
		);

		await waitFor(() => expect(view.getByTestId("title-0").textContent).toBe("watched:none"));

		expect(requests).toEqual([]);
	});
});
