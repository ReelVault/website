import { afterAll, afterEach, describe, expect, test } from "bun:test";
import type { WatchStatusesResponse } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * Every poster on a grid asks for its own watch status, but the cards that mount together must
 * share ONE `GET /me/watch-statuses` request, and each card must read its own row of the reply.
 */

ensureDom();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");
const { useWatchStatus } = await import("@/client/hooks/use-watch-status");

const requests: string[][] = [];
const originalGetWatchStatuses = reelvault.me.getWatchStatuses.bind(reelvault.me);

reelvault.me.getWatchStatuses = (ids: string[]): Promise<WatchStatusesResponse> => {
	requests.push(ids);

	return Promise.resolve({
		statuses: [
			{ metadataId: "title-0", status: "watched", progressPercent: null },
			{ metadataId: "title-1", status: "in_progress", progressPercent: 40 },
		],
	});
};

function Card({ metadataId }: { metadataId: string }) {
	const { status, progressPercent } = useWatchStatus(metadataId);

	return <li data-testid={metadataId}>{`${status}:${progressPercent ?? "none"}`}</li>;
}

const TITLE_IDS = Array.from({ length: 60 }, (_, index) => `title-${index}`);

afterEach(() => {
	cleanup();
	requests.length = 0;
});

afterAll(async () => {
	reelvault.me.getWatchStatuses = originalGetWatchStatuses;
	// React can still have a scheduler callback queued after the last unmount;
	// dropping `window` before it runs breaks its event lookup in the next file.
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	unregisterDom();
});

describe("poster watch status", () => {
	test("sixty cards that mount together load their status with one request", async () => {
		const view = render(
			<QueryClientProvider client={new QueryClient()}>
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
	});
});
