import { afterEach, describe, expect, mock, test } from "bun:test";

import { hashKey, QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource, mockRouter } from "@/test-utils/test-harness";

/**
 * A grid of cards shares ONE action host: one mutation set, and an action on
 * one card marks only that card pending (keyed by its id) while the title
 * state of every card still lives in the single batch entry.
 */

ensureDom();

function deferred<T>() {
	let resolvePromise!: (value: T) => void;
	const promise = new Promise<T>((resolve) => {
		resolvePromise = resolve;
	});

	return {
		promise,
		resolve: (value?: T) => resolvePromise(value as T),
	};
}

let toggleGate = deferred<unknown>();
let markGate = deferred<unknown>();

interface ServerState {
	inDefaultList: boolean;
	status: "unwatched" | "in_progress" | "watched";
	progressPercent: number | null;
}
const serverStates: Record<string, ServerState> = {
	"title-a": { inDefaultList: false, status: "unwatched", progressPercent: null },
	"title-b": { inDefaultList: false, status: "unwatched", progressPercent: null },
};
const toggled: string[] = [];

await mockRouter({ useNavigate: () => () => Promise.resolve() });
await mockClientResource({
	me: {
		get: () => Promise.resolve({ user: { id: "user-1" }, profile: null }),
		getPermissions: () => Promise.resolve({ permissions: [], capabilities: {} }),
		getPlaybackSuggestions: (metadataId: string) => Promise.resolve({ suggestion: { mediaFileId: `file-${metadataId}` } }),
		bulkCreateWatchedHistory: (ids: string[]) => {
			for (const mediaFileId of ids) {
				const metadataId = mediaFileId.replace("file-", "");
				const row = serverStates[metadataId];
				if (row) serverStates[metadataId] = { ...row, status: "watched" };
			}

			return markGate.promise;
		},
		resetPlaybackProgress: () => Promise.resolve(),
	},
	playlists: {
		addToDefaultList: (metadataId: string) => {
			toggled.push(metadataId);
			const row = serverStates[metadataId];
			if (row) serverStates[metadataId] = { ...row, inDefaultList: true };

			return toggleGate.promise;
		},
		deleteFromDefaultList: () => Promise.resolve(),
	},
	metadata: {
		list: (query: { metadataIds?: string }) => {
			const ids = (query.metadataIds ?? "").split(",").filter(Boolean);

			return Promise.resolve({
				data: ids.filter((id) => serverStates[id]).map((id) => ({ id, state: serverStates[id] })),
				page: 1,
				limit: 500,
				total: ids.length,
				totalPages: 1,
				hasMore: false,
			});
		},
	},
});

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { MetadataCardActionsProvider } = await import("@/components/cards/metadata-card-actions-provider");
const { useMetadataCardActions } = await import("@/components/cards/use-metadata-card-actions");
const { mePlaybackKeys } = await import("@/client/utils/query-keys");

function ProbeCard({ metadataId }: { metadataId: string }) {
	const actions = useMetadataCardActions({ id: metadataId, title: metadataId });

	return (
		<div>
			<span data-testid={`${metadataId}-state`}>
				{`${actions.isOnWatchlist}:${actions.isWatchlistPending}:${actions.isMarkingWatched}`}
			</span>
			<button type="button" onClick={actions.handleAddToWatchlist}>
				{`toggle-${metadataId}`}
			</button>
			<button type="button" onClick={actions.handleMarkWatched}>
				{`mark-${metadataId}`}
			</button>
		</div>
	);
}

function renderGrid(client: QueryClient) {
	return render(
		<QueryClientProvider client={client}>
			<MetadataCardActionsProvider>
				<ProbeCard metadataId="title-a" />
				<ProbeCard metadataId="title-b" />
			</MetadataCardActionsProvider>
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	toggled.length = 0;
	serverStates["title-a"] = { inDefaultList: false, status: "unwatched", progressPercent: null };
	serverStates["title-b"] = { inDefaultList: false, status: "unwatched", progressPercent: null };
	toggleGate = deferred<unknown>();
	markGate = deferred<unknown>();
});

registerDomSuite(() => {
	mock.restore();
});

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("MetadataCardActionsProvider", () => {
	test("cards share one title-state entry; toggling one card pends only that card", async () => {
		const client = newClient();
		const view = renderGrid(client);

		await waitFor(() => expect(view.getByTestId("title-a-state").textContent).toBe("false:false:false"));
		await waitFor(() => expect(client.getQueryData(mePlaybackKeys.titleStates())).toBeDefined());
		// One shared title-state entry for both cards (suggestion entries stay per title, lazily enabled).
		expect(
			client
				.getQueryCache()
				.getAll()
				.filter((q) => q.queryHash === hashKey(mePlaybackKeys.titleStates())),
		).toHaveLength(1);
		expect(client.getQueryData(mePlaybackKeys.titleStates())).toMatchObject({
			"title-a": { inDefaultList: false },
			"title-b": { inDefaultList: false },
		});

		fireEvent.click(view.getByRole("button", { name: "toggle-title-a" }));

		await waitFor(() => expect(view.getByTestId("title-a-state").textContent).toBe("true:true:false"));
		expect(view.getByTestId("title-b-state").textContent).toBe("false:false:false");
		expect(toggled).toEqual(["title-a"]);

		await act(async () => {
			toggleGate.resolve();
			await toggleGate.promise;
		});
		await waitFor(() => expect(view.getByTestId("title-a-state").textContent).toBe("true:false:false"));
		expect(view.getByTestId("title-b-state").textContent).toBe("false:false:false");
	});

	test("marking one card watched pends only that card", async () => {
		const client = newClient();
		const view = renderGrid(client);

		await waitFor(() => expect(view.getByTestId("title-b-state").textContent).toBe("false:false:false"));

		fireEvent.click(view.getByRole("button", { name: "mark-title-b" }));

		await waitFor(() => expect(view.getByTestId("title-b-state").textContent).toBe("false:false:true"));
		expect(view.getByTestId("title-a-state").textContent).toBe("false:false:false");

		await act(async () => {
			markGate.resolve();
			await markGate.promise;
		});
		await waitFor(() => expect(view.getByTestId("title-b-state").textContent).toBe("false:false:false"));
	});
});
