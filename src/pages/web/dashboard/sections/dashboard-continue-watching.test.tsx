import { afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import type { ContinueWatchingItem, ContinueWatchingQuery } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * Paused titles are durable server rows: one `includeDismissed` response carries both
 * the visible row and the dismissed row with its stamp. No local snapshot is needed.
 */

beforeAll(() => ensureDom());

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { m } = await import("@/paraglide/messages");
const { overwriteGetLocale } = await import("@/paraglide/runtime");

overwriteGetLocale(() => "en");

interface CardProps {
	item: ContinueWatchingItem;
	onDismiss?: (item: ContinueWatchingItem) => void;
	onRestore?: (item: ContinueWatchingItem) => void;
	onReset?: (mediaFileId: string) => void;
	onTogglePin?: (item: ContinueWatchingItem) => void;
}

function MockCard({ item, onDismiss, onRestore, onReset, onTogglePin }: CardProps) {
	return (
		<div data-testid={`card-${item.mediaFileId}`}>
			<span>{item.metadata.title}</span>
			{item.pinned ? <span data-testid={`pinned-${item.mediaFileId}`}>pinned</span> : null}
			{onRestore ? (
				<button type="button" onClick={() => onRestore(item)}>{`restore-${item.mediaFileId}`}</button>
			) : (
				<button type="button" onClick={() => onDismiss?.(item)}>{`dismiss-${item.mediaFileId}`}</button>
			)}
			{onTogglePin ? (
				<button
					type="button"
					data-testid={`${item.pinned ? "unpin" : "pin"}-${item.mediaFileId}`}
					onClick={() => onTogglePin(item)}
				>{`${item.pinned ? "unpin" : "pin"}-${item.mediaFileId}`}</button>
			) : null}
			{onReset ? <button type="button" onClick={() => onReset(item.mediaFileId)}>{`remove-${item.mediaFileId}`}</button> : null}
		</div>
	);
}

await mock.module("@/components/cards/continue-watching-card", () => ({ ContinueWatchingCard: MockCard }));

const successToasts: string[] = [];
const undoActions: Array<() => void> = [];
await mock.module("@/utils/toast-facade", () => ({
	toast: {
		success: (message: string, options?: { action?: { onClick: () => void } }) => {
			successToasts.push(message);
			if (options?.action) undoActions.push(options.action.onClick);
		},
	},
}));

const toastErrors: Array<{ message: string; error: unknown }> = [];
await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string, error: unknown) => {
		toastErrors.push({ message, error });
	},
}));

function makeItem(id: string, title: string, dismissedAt?: string): ContinueWatchingItem {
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
		...(dismissedAt === undefined ? {} : { dismissedAt }),
	};
}

const FIRST = makeItem("a", "First title");
const PAUSED = makeItem("b", "Paused title", "2026-11-28T10:00:00.000Z");

let rows: ContinueWatchingItem[] = [FIRST, PAUSED];
const requests: ContinueWatchingQuery[] = [];
const restoreCalls: Array<[string, { position: number }]> = [];
const resetCalls: string[] = [];
const pinCalls: string[] = [];
const unpinCalls: string[] = [];
let pinFails = false;

await mockClientResource({
	me: {
		getContinueWatching: (query?: ContinueWatchingQuery | number) => {
			requests.push(typeof query === "number" ? { limit: query } : (query ?? {}));
			return Promise.resolve({ data: rows.map((row) => ({ ...row })) });
		},
		dismissContinueWatching: (metadataId: string) => {
			rows = rows.map((row) => (row.metadata.id === metadataId ? { ...row, dismissedAt: "2026-11-29T10:00:00.000Z" } : row));
			return Promise.resolve({ success: true as const });
		},
		resetPlaybackProgress: (mediaFileId: string) => {
			resetCalls.push(mediaFileId);
			rows = rows.filter((row) => row.mediaFileId !== mediaFileId);
			return Promise.resolve({ success: true as const });
		},
		updatePlaybackProgress: (mediaFileId: string, body: { position: number }) => {
			restoreCalls.push([mediaFileId, body]);
			rows = rows.map((row) => (row.mediaFileId === mediaFileId ? { ...row, dismissedAt: null } : row));
			return Promise.resolve({ success: true as const });
		},
		pinContinueWatching: (metadataId: string) => {
			pinCalls.push(metadataId);
			if (pinFails) return Promise.reject(new Error("pin failed"));
			rows = rows.map((row) => (row.metadata.id === metadataId ? { ...row, pinned: true } : row));
			return Promise.resolve({ success: true as const });
		},
		unpinContinueWatching: (metadataId: string) => {
			unpinCalls.push(metadataId);
			rows = rows.map((row) => (row.metadata.id === metadataId ? { ...row, pinned: false } : row));
			return Promise.resolve({ success: true as const });
		},
	},
});

const { default: DashboardContinueWatching } = await import("@/pages/web/dashboard/sections/dashboard-continue-watching");

function renderDashboard() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

	return {
		...render(
			<QueryClientProvider client={client}>
				<DashboardContinueWatching />
			</QueryClientProvider>,
		),
		client,
	};
}

function pausedContent(view: { container: HTMLElement }): HTMLElement {
	return view.container.querySelector('[data-slot="collapsible-content"]') as HTMLElement;
}

beforeEach(() => {
	localStorage.clear();
	rows = [FIRST, PAUSED];
	requests.length = 0;
	restoreCalls.length = 0;
	resetCalls.length = 0;
	undoActions.length = 0;
	pinCalls.length = 0;
	unpinCalls.length = 0;
	pinFails = false;
	successToasts.length = 0;
	toastErrors.length = 0;
});

afterEach(() => {
	cleanup();
});

registerDomSuite(() => {
	mock.restore();
});

describe("continue watching paused section", () => {
	test("one includeDismissed request splits visible and paused server rows", async () => {
		const view = renderDashboard();

		await waitFor(() => expect(view.getByTestId("card-file-a")).toBeTruthy());
		expect(requests).toHaveLength(1);
		expect(requests[0]).toEqual({ sortBy: "lastWatched", sortOrder: "desc", includeDismissed: true, limit: 12 });

		fireEvent.click(view.getByText(m.web_paused_section()));

		await waitFor(() => expect(pausedContent(view).textContent).toContain("Paused title"));
		expect(pausedContent(view).textContent).toContain("restore-file-b");
		const mainRow = view.getByTestId("card-file-a").parentElement as HTMLElement;
		expect(mainRow.querySelector('[data-testid="card-file-b"]')).toBeNull();
		expect(requests).toHaveLength(1);
	});

	test("a paused row survives a reload because it comes from the server", async () => {
		const first = renderDashboard();
		await waitFor(() => expect(first.getByTestId("card-file-a")).toBeTruthy());
		first.unmount();

		localStorage.clear();
		const second = renderDashboard();
		await waitFor(() => expect(second.getByTestId("card-file-a")).toBeTruthy());
		fireEvent.click(second.getByText(m.web_paused_section()));

		await waitFor(() => expect(pausedContent(second).textContent).toContain("Paused title"));
		expect(requests).toHaveLength(2);
		expect(requests[1]).toMatchObject({ includeDismissed: true });
	});

	test("dismissing moves the row to Paused and restoring writes progress and refetches", async () => {
		const view = renderDashboard();
		await waitFor(() => expect(view.getByTestId("card-file-a")).toBeTruthy());

		fireEvent.click(view.getByTestId("card-file-a").querySelector("button") as HTMLButtonElement);

		await waitFor(() => expect(view.getByText(m.web_paused_count({ count: 2 }))).not.toBeNull());
		fireEvent.click(view.getByText(m.web_paused_section()));
		await waitFor(() => expect(pausedContent(view).textContent).toContain("First title"));
		const mainRow = view.getByTestId("card-file-b").parentElement as HTMLElement;
		expect(mainRow.querySelector('[data-testid="card-file-a"]')).toBeNull();

		const requestCount = requests.length;
		fireEvent.click(view.getByText("restore-file-a"));

		await waitFor(() => expect(restoreCalls).toEqual([["file-a", { position: 30 }]]));
		await waitFor(() => expect(view.getByTestId("card-file-a")).toBeTruthy());
		expect(requests.length).toBeGreaterThan(requestCount);
		expect(successToasts).toContain(m.toast_me_playback_restored());
	});

	test("the dismiss toast offers Undo, which restores the title", async () => {
		const view = renderDashboard();
		await waitFor(() => expect(view.getByTestId("card-file-a")).toBeTruthy());

		fireEvent.click(view.getByTestId("card-file-a").querySelector("button") as HTMLButtonElement);

		await waitFor(() => expect(undoActions).toHaveLength(1));
		expect(successToasts).toContain(m.toast_me_playback_dismissed());
		undoActions[0]?.();

		await waitFor(() => expect(restoreCalls).toEqual([["file-a", { position: 30 }]]));
		await waitFor(() => expect(view.queryByText(m.web_paused_count({ count: 2 }))).toBeNull());
	});

	test("removing progress from the last paused title clears the server row and hides the Paused section", async () => {
		const view = renderDashboard();
		await waitFor(() => expect(view.getByTestId("card-file-a")).toBeTruthy());

		fireEvent.click(view.getByText(m.web_paused_section()));
		await waitFor(() => expect(pausedContent(view).textContent).toContain("Paused title"));

		fireEvent.click(view.getByText("remove-file-b"));

		await waitFor(() => expect(resetCalls).toEqual(["file-b"]));
		await waitFor(() => expect(view.queryByText(m.web_paused_section())).toBeNull());
		expect(view.getByTestId("card-file-a")).toBeTruthy();
	});

	test("pin and unpin work from visible and paused cards and refetch the row", async () => {
		const view = renderDashboard();
		await waitFor(() => expect(view.getByTestId("card-file-a")).toBeTruthy());

		fireEvent.click(view.getByTestId("pin-file-a"));
		await waitFor(() => expect(pinCalls).toEqual(["meta-a"]));
		await waitFor(() => expect(view.getByTestId("pinned-file-a")).not.toBeNull());
		expect(successToasts).toContain(m.toast_me_cw_pinned());

		const requestCount = requests.length;
		fireEvent.click(view.getByText(m.web_paused_section()));
		await waitFor(() => expect(pausedContent(view).textContent).toContain("Paused title"));
		fireEvent.click(view.getByTestId("pin-file-b"));

		await waitFor(() => expect(pinCalls).toEqual(["meta-a", "meta-b"]));
		expect(requests.length).toBeGreaterThan(requestCount);

		fireEvent.click(view.getByTestId("unpin-file-a"));
		await waitFor(() => expect(unpinCalls).toEqual(["meta-a"]));
		await waitFor(() => expect(view.queryByTestId("pinned-file-a")).toBeNull());
		expect(successToasts).toContain(m.toast_me_cw_unpinned());
	});

	test("a failed pin shows the translated error toast", async () => {
		pinFails = true;
		const view = renderDashboard();
		await waitFor(() => expect(view.getByTestId("card-file-a")).toBeTruthy());

		fireEvent.click(view.getByTestId("pin-file-a"));

		await waitFor(() => expect(toastErrors).toHaveLength(1));
		expect(toastErrors[0]?.message).toBe(m.toast_me_cw_pin_failed());
		expect(pinCalls).toEqual(["meta-a"]);
		expect(successToasts).not.toContain(m.toast_me_cw_pinned());
	});
});
