import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * A failed refetch of the playlist details or its items keeps the header and
 * the list on screen from the cache; the full error state needs missing data.
 */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter({ useNavigate: () => () => Promise.resolve() });

function StubDragDropProvider({ children }: { children: unknown }) {
	return <>{children as never}</>;
}

await mock.module("@dnd-kit/react", () => ({
	DragDropProvider: StubDragDropProvider,
}));

await mock.module("@dnd-kit/react/sortable", () => ({
	useSortable: () => ({ ref: undefined, handleRef: undefined, isDragging: false }),
}));

await mock.module("@dnd-kit/helpers", () => ({
	move: (items: unknown) => items,
}));

let playlistData: { id: string; name: string; itemCount: number } | undefined;
let playlistError: Error | null = null;
let itemsData: { data: Array<{ id: string; status: string; metadata: { title: string } }>; hiddenCount: number } | undefined;
let itemsError = false;
let refetchCalls = 0;

const refetch = () => {
	refetchCalls++;

	return Promise.resolve();
};

await mock.module("@/client/hooks/use-playlists", () => ({
	usePlaylist: () => ({ data: playlistData, isPending: false, error: playlistError, refetch }),
	usePlaylistItems: () => ({
		data: itemsData,
		isPending: false,
		isError: itemsError,
		error: itemsError ? new Error("offline") : null,
		refetch,
	}),
	useDeletePlaylist: () => ({ mutateAsync: () => Promise.resolve() }),
	useRemovePlaylistItem: () => ({ mutate: () => undefined, isPending: false }),
	useReorderPlaylistItems: () => ({ mutate: () => undefined, isPending: false }),
}));

function StubMetadataCard({ metadata }: { metadata: { title: string } }) {
	return <div>{metadata.title}</div>;
}

await mock.module("@/components/cards/metadata-card", () => ({
	MetadataCard: StubMetadataCard,
}));

function StubLazyRender({ children }: { children: () => unknown }) {
	return <>{children() as never}</>;
}

await mock.module("@/components/lazy-render", () => ({
	LazyRender: StubLazyRender,
}));

await mock.module("@/components/playlist-name-dialog", () => ({
	PlaylistNameDialog: () => null,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { default: PlaylistByIdPage } = await import("@/pages/web/playlists/playlist-by-id-page");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
/** The page mounts cards whose action host reads the query client. */
function renderPage() {
	return render(
		<QueryClientProvider client={queryClient}>
			<PlaylistByIdPage id="pl-1" />
		</QueryClientProvider>,
	);
}

const PLAYLIST = { id: "pl-1", name: "Evening films", itemCount: 1 };
const ITEMS = { data: [{ id: "item-1", status: "available", metadata: { title: "Cached Film" } }], hiddenCount: 0 };

afterEach(() => {
	playlistData = undefined;
	playlistError = null;
	itemsData = undefined;
	itemsError = false;
	refetchCalls = 0;
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("playlist page gate", () => {
	test("a failed refetch with cached playlist and items keeps the header and the list", () => {
		playlistData = PLAYLIST;
		playlistError = new Error("offline");
		itemsData = ITEMS;
		itemsError = true;
		const view = renderPage();

		expect(view.getByText("Evening films")).toBeTruthy();
		expect(view.getByText("Cached Film")).toBeTruthy();
		expect(view.queryByText("Could not fetch the playlists.")).toBeNull();
	});

	test("a cold items failure shows the error state with a retry", () => {
		playlistData = PLAYLIST;
		itemsError = true;
		const view = renderPage();

		expect(view.getByText("Could not fetch the playlists.")).toBeTruthy();
		expect(view.queryByText("Cached Film")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetchCalls).toBeGreaterThan(0);
	});
});
