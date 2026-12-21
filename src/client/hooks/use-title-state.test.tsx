import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { mePlaybackKeys } from "@/client/utils/query-keys";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * Every card reads its profile state from ONE batch entry: N cards share a
 * single cache entry and a single request, a later card under a fresh entry
 * joins the shared fetch, and one invalidation refreshes every card.
 */

ensureDom();

const { act, cleanup, render, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");
const { useTitleState } = await import("@/client/hooks/use-title-state");

interface ServerState {
	inDefaultList: boolean;
	status: "unwatched" | "in_progress" | "watched";
	progressPercent: number | null;
}

const serverStates: Record<string, ServerState> = {
	"title-0": { inDefaultList: true, status: "watched", progressPercent: null },
	"title-1": { inDefaultList: false, status: "in_progress", progressPercent: 40 },
	"title-2": { inDefaultList: false, status: "unwatched", progressPercent: null },
};
const requests: string[][] = [];
const originalGetAll = reelvault.metadata.list.bind(reelvault.metadata);

reelvault.metadata.list = ((query?: { metadataIds?: string }) => {
	const ids = (query?.metadataIds ?? "").split(",").filter(Boolean);
	requests.push(ids);

	return Promise.resolve({
		data: ids.filter((id) => serverStates[id]).map((id) => ({ id, state: serverStates[id] })),
		page: 1,
		limit: 500,
		total: ids.length,
		totalPages: 1,
		hasMore: false,
	});
}) as typeof reelvault.metadata.list;

function Probe({ metadataId }: { metadataId: string }) {
	const state = useTitleState(metadataId);

	return (
		<li data-testid={metadataId}>{state ? `${state.inDefaultList}:${state.status}:${state.progressPercent ?? "none"}` : "loading"}</li>
	);
}

const TITLE_IDS = Object.keys(serverStates);

afterEach(() => {
	cleanup();
	requests.length = 0;
});

afterAll(() => {
	reelvault.metadata.list = originalGetAll;
});
registerDomSuite();

describe("shared title state", () => {
	test("N cards share one cache entry and one batched request", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = render(
			<QueryClientProvider client={client}>
				<ul>
					{TITLE_IDS.map((metadataId) => (
						<Probe key={metadataId} metadataId={metadataId} />
					))}
				</ul>
			</QueryClientProvider>,
		);

		await waitFor(() => expect(view.getByTestId("title-0").textContent).toBe("true:watched:none"));

		expect(requests).toEqual([TITLE_IDS]);
		expect(view.getByTestId("title-1").textContent).toBe("false:in_progress:40");
		expect(client.getQueryCache().getAll()).toHaveLength(1);
		expect(client.getQueryCache().getAll()[0]?.queryKey).toEqual(mePlaybackKeys.titleStates());
	});

	test("a progress invalidation refetches the one entry and updates every card", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = render(
			<QueryClientProvider client={client}>
				<ul>
					{TITLE_IDS.map((metadataId) => (
						<Probe key={metadataId} metadataId={metadataId} />
					))}
				</ul>
			</QueryClientProvider>,
		);

		await waitFor(() => expect(view.getByTestId("title-1").textContent).toBe("false:in_progress:40"));

		serverStates["title-1"] = { inDefaultList: true, status: "watched", progressPercent: null };
		await act(async () => {
			await client.invalidateQueries({ queryKey: mePlaybackKeys.progressAll() });
		});

		await waitFor(() => expect(view.getByTestId("title-1").textContent).toBe("true:watched:none"));
		expect(view.getByTestId("title-0").textContent).toBe("true:watched:none");
		expect(requests).toHaveLength(2);
	});

	test("an invalidation after a card unmounts refetches only the still-mounted ids and drops the stale row", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = render(
			<QueryClientProvider client={client}>
				<ul>
					<Probe metadataId="title-0" />
					<Probe metadataId="title-2" />
				</ul>
			</QueryClientProvider>,
		);

		await waitFor(() => expect(view.getByTestId("title-2").textContent).toBe("false:unwatched:none"));
		expect(requests).toEqual([["title-0", "title-2"]]);

		view.rerender(
			<QueryClientProvider client={client}>
				<ul>
					<Probe metadataId="title-0" />
				</ul>
			</QueryClientProvider>,
		);

		await act(async () => {
			await client.invalidateQueries({ queryKey: mePlaybackKeys.progressAll() });
		});

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1]).toEqual(["title-0"]);
		expect(client.getQueryData<Record<string, unknown>>(mePlaybackKeys.titleStates())).toEqual({
			"title-0": { inDefaultList: true, status: "watched", progressPercent: null },
		});
	});

	test("a card mounting later under the fresh entry fetches only its missing row", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = render(
			<QueryClientProvider client={client}>
				<ul>
					<Probe metadataId="title-0" />
				</ul>
			</QueryClientProvider>,
		);

		await waitFor(() => expect(view.getByTestId("title-0").textContent).toBe("true:watched:none"));

		view.rerender(
			<QueryClientProvider client={client}>
				<ul>
					<Probe metadataId="title-0" />
					<Probe metadataId="title-2" />
				</ul>
			</QueryClientProvider>,
		);

		await waitFor(() => expect(view.getByTestId("title-2").textContent).toBe("false:unwatched:none"));
		expect(requests).toEqual([["title-0"], ["title-2"]]);
		expect(client.getQueryCache().getAll()).toHaveLength(1);
	});
});
