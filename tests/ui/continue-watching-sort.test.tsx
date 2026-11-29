import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import type { ContinueWatchingItem, ContinueWatchingQuery } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { withOverrides } from "./client-mock";
import { ensureDom, unregisterDom } from "./register-dom";

/** Sort parameters go to the server; the browser keeps its order and its choice across reloads. */

beforeAll(() => ensureDom());

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { m } = await import("@/paraglide/messages");
const { overwriteGetLocale } = await import("@/paraglide/runtime");

overwriteGetLocale(() => "en");

function makeItem(id: string, title: string): ContinueWatchingItem {
	return {
		mediaFileId: `file-${id}`,
		metadata: { id: `meta-${id}`, title, type: "movie" },
		backdropId: null,
		backdropUpdatedAt: null,
		episode: null,
		position: 30,
		duration: 100,
		progressPercent: 30,
		pinned: false,
		dismissedAt: null,
	};
}

const ALPHA = makeItem("a", "Alpha");
const ZEBRA = makeItem("z", "Zebra");
const MIDDLE = makeItem("m", "Middle");

const requests: ContinueWatchingQuery[] = [];

function serverOrder(query: ContinueWatchingQuery): ContinueWatchingItem[] {
	// Deliberately not alphabetical: the UI must show the order the server sent.
	if (query.sortBy === "title") return [ZEBRA, ALPHA, MIDDLE];
	if (query.sortBy === "addedAt") return [MIDDLE, ZEBRA, ALPHA];
	if (query.sortBy === "pinned") return [ALPHA, MIDDLE, ZEBRA];

	return [ALPHA, ZEBRA, MIDDLE];
}

const realClient = await import("@/client/client");
await mock.module("@/client/client", () => ({
	...realClient,
	reelvault: withOverrides(realClient.reelvault, {
		me: withOverrides(realClient.reelvault.me, {
			getContinueWatching: (query?: ContinueWatchingQuery | number) => {
				const resolved = typeof query === "number" ? { limit: query } : (query ?? {});
				requests.push(resolved);
				return Promise.resolve({ data: serverOrder(resolved) });
			},
		}),
	}),
}));

const { useContinueWatching } = await import("@/client/hooks/use-continue-watching");

function Probe() {
	const { items, sort, changeSort } = useContinueWatching();

	return (
		<>
			<span data-testid="order">{items.map((item) => item.mediaFileId).join(",")}</span>
			<span data-testid="sort">{`${sort.sortBy}:${sort.sortOrder}`}</span>
			<button type="button" onClick={() => changeSort({ sortBy: "title", sortOrder: "asc" })}>
				title-asc
			</button>
			<button type="button" onClick={() => changeSort({ sortBy: "addedAt", sortOrder: "desc" })}>
				added-desc
			</button>
		</>
	);
}

function renderWith(children: ReactNode) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

	return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}

function MockCard({ item }: { item: ContinueWatchingItem }) {
	return <div data-testid={`card-${item.mediaFileId}`}>{item.metadata.title}</div>;
}

await mock.module("@/components/cards/continue-watching-card", () => ({ ContinueWatchingCard: MockCard }));
const { default: DashboardContinueWatching } = await import("@/pages/web/dashboard/sections/dashboard-continue-watching");

beforeEach(() => {
	localStorage.clear();
	requests.length = 0;
});

afterEach(() => {
	cleanup();
});

afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("continue watching server-side sort", () => {
	test("defaults to last watched descending and keeps the server's order", async () => {
		const view = renderWith(<Probe />);

		await waitFor(() => expect(view.getByTestId("order").textContent).toBe("file-a,file-z,file-m"));
		expect(requests).toEqual([{ sortBy: "lastWatched", sortOrder: "desc", includeDismissed: true, limit: 12 }]);
	});

	test("sends each sort change to the server and renders that response unchanged", async () => {
		const view = renderWith(<Probe />);
		await waitFor(() => expect(view.getByTestId("order").textContent).toBe("file-a,file-z,file-m"));

		fireEvent.click(view.getByText("title-asc"));

		await waitFor(() => expect(view.getByTestId("sort").textContent).toBe("title:asc"));
		await waitFor(() => expect(view.getByTestId("order").textContent).toBe("file-z,file-a,file-m"));
		expect(requests[1]).toEqual({ sortBy: "title", sortOrder: "asc", includeDismissed: true, limit: 12 });
		expect(requests).toHaveLength(2);

		fireEvent.click(view.getByText("added-desc"));

		await waitFor(() => expect(view.getByTestId("order").textContent).toBe("file-m,file-z,file-a"));
		expect(requests[2]).toMatchObject({ sortBy: "addedAt", sortOrder: "desc" });
	});

	test("persists the sort choice across a reload", async () => {
		const first = renderWith(<Probe />);
		await waitFor(() => expect(first.getByTestId("order").textContent).toBe("file-a,file-z,file-m"));

		act(() => first.getByText("title-asc").click());
		await waitFor(() => expect(first.getByTestId("sort").textContent).toBe("title:asc"));
		first.unmount();
		requests.length = 0;

		const second = renderWith(<Probe />);
		await waitFor(() => expect(second.getByTestId("sort").textContent).toBe("title:asc"));
		await waitFor(() => expect(requests).toHaveLength(1));
		expect(requests[0]).toMatchObject({ sortBy: "title", sortOrder: "asc", includeDismissed: true });
		await waitFor(() => expect(second.getByTestId("order").textContent).toBe("file-z,file-a,file-m"));
	});

	test("exposes labelled sort controls on the dashboard row", async () => {
		const view = renderWith(<DashboardContinueWatching />);
		await waitFor(() => expect(view.getByTestId("card-file-a")).toBeTruthy());

		expect(view.getByLabelText(m.web_cw_sort_label())).toBeTruthy();
		expect(view.getByLabelText(m.web_sort_order_label())).toBeTruthy();
	});
});
