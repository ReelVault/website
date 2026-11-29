import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { ContinueWatchingItem } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDom, unregisterDom } from "./register-dom";

/** A dismissed row stays available for restore in the collapsed Paused section. */

beforeAll(() => ensureDom());

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { overwriteGetLocale } = await import("@/paraglide/runtime");

overwriteGetLocale(() => "en");

interface CardProps {
	item: ContinueWatchingItem;
	onDismiss: (item: ContinueWatchingItem) => void;
	onRestore?: (item: ContinueWatchingItem) => void;
}

function MockCard({ item, onDismiss, onRestore }: CardProps) {
	return (
		<div data-testid={`card-${item.mediaFileId}`}>
			<span>{item.metadata.title}</span>
			{onRestore ? (
				<button type="button" onClick={() => onRestore(item)}>{`restore-${item.mediaFileId}`}</button>
			) : (
				<button type="button" onClick={() => onDismiss(item)}>{`dismiss-${item.mediaFileId}`}</button>
			)}
		</div>
	);
}

await mock.module("@/components/cards/continue-watching-card", () => ({ ContinueWatchingCard: MockCard }));

const { reelvault } = await import("@/client/client");
const { default: DashboardContinueWatching } = await import("@/pages/web/dashboard/sections/dashboard-continue-watching");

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

const FIRST = makeItem("a", "First title");
const SECOND = makeItem("b", "Second title");
let serverItems: ContinueWatchingItem[] = [FIRST, SECOND];
const restoreCalls: Array<[string, { position: number }]> = [];

const originalGet = reelvault.me.getContinueWatching.bind(reelvault.me);
const originalDismiss = reelvault.me.dismissContinueWatching.bind(reelvault.me);
const originalUpdate = reelvault.me.updatePlaybackProgress.bind(reelvault.me);

reelvault.me.getContinueWatching = () => Promise.resolve({ data: [...serverItems] });
reelvault.me.dismissContinueWatching = (metadataId: string) => {
	serverItems = serverItems.filter((item) => item.metadata.id !== metadataId);

	return Promise.resolve({ success: true as const });
};
reelvault.me.updatePlaybackProgress = (mediaFileId: string, body: { position: number }) => {
	restoreCalls.push([mediaFileId, body]);
	const item = [FIRST, SECOND].find((entry) => entry.mediaFileId === mediaFileId);
	if (item) serverItems = [item, ...serverItems.filter((entry) => entry.mediaFileId !== mediaFileId)];

	return Promise.resolve({ success: true as const });
};

function renderDashboard() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return render(
		<QueryClientProvider client={client}>
			<DashboardContinueWatching />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	serverItems = [FIRST, SECOND];
	restoreCalls.length = 0;
});

afterAll(() => {
	reelvault.me.getContinueWatching = originalGet;
	reelvault.me.dismissContinueWatching = originalDismiss;
	reelvault.me.updatePlaybackProgress = originalUpdate;
	mock.restore();
	unregisterDom();
});

describe("continue watching paused section", () => {
	test("dismissed row leaves the main row, shows up under Paused and restores by media file id", async () => {
		const view = renderDashboard();
		await waitFor(() => expect(view.getByTestId("card-file-a")).toBeTruthy());

		fireEvent.click(view.getByTestId("card-file-a").querySelector("button") as HTMLButtonElement);

		await waitFor(() => expect(view.getByText("Paused")).not.toBeNull());
		fireEvent.click(view.getByText("Paused"));

		await waitFor(() => expect(view.container.querySelector('[data-slot="collapsible-content"]')?.textContent).toContain("First title"));
		const mainRow = view.getByTestId("card-file-b").parentElement as HTMLElement;
		expect(mainRow.querySelector('[data-testid="card-file-a"]')).toBeNull();
		const pausedContent = view.container.querySelector('[data-slot="collapsible-content"]') as HTMLElement;
		expect(pausedContent.querySelector('[data-testid="card-file-a"]')).not.toBeNull();
		expect(pausedContent.textContent).not.toContain("dismiss-file-a");

		fireEvent.click(view.getByText("restore-file-a"));

		await waitFor(() => expect(restoreCalls).toEqual([["file-a", { position: 30 }]]));
		await waitFor(() => expect(view.queryByText("Paused")).toBeNull());
		expect(view.getByTestId("card-file-a")).toBeTruthy();
	});
});
