import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * Adding a title a playlist already holds answers 409 `playlists.item_duplicate`. That is shown as a friendly info
 * toast, not as the generic add failure; any other failure keeps the generic error toast.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the hook.
ensureDom();
registerDomSuite();

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { ReelVaultError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { useAddPlaylistItem, usePlaylistItems, useReorderPlaylistItems } = await import("@/client/hooks/use-playlists");
const { m } = await import("@/paraglide/messages");
const { toast } = await import("@/utils/toast-facade");

overwriteGetLocale(() => "en");

const ADD_URL = "/v1/me/playlists/playlist-1/items";

/** One add button, the way the playlist menus call the mutation. */
function AddButton() {
	const addItem = useAddPlaylistItem();

	return (
		<button type="button" onClick={() => addItem.mutate({ playlistId: "playlist-1", playlistName: "Weekend", metadataId: "title-1" })}>
			Add
		</button>
	);
}

/** Drags by sending the loaded items' ids in their current order, the way the detail page does. */
function ReorderProbe() {
	const items = usePlaylistItems("playlist-1");
	const reorder = useReorderPlaylistItems();
	const ids = (items.data?.data ?? []).map((item) => item.id);

	return (
		<button type="button" disabled={ids.length === 0} onClick={() => reorder.mutate({ playlistId: "playlist-1", itemIds: ids })}>
			{`Save order (${ids.length})`}
		</button>
	);
}

function renderButton() {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<AddButton />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	mock.restore();
});

describe("adding a title that the playlist already holds", () => {
	test("409 playlists.item_duplicate shows the friendly info toast and no error toast", async () => {
		spyOn(reelvault.playlists, "addItem").mockRejectedValue(
			new ReelVaultError(409, "Conflict", { code: "playlists.item_duplicate" }, ADD_URL),
		);
		const info = spyOn(toast, "info").mockImplementation(() => undefined);
		const error = spyOn(toast, "error").mockImplementation(() => undefined);
		const view = renderButton();

		fireEvent.click(view.getByRole("button", { name: "Add" }));

		await waitFor(() => expect(info).toHaveBeenCalledTimes(1));
		expect(info.mock.calls[0]?.[0]).toBe(m.toast_playlist_item_duplicate());
		expect(info.mock.calls[0]?.[0]).toBe("This title is already on this playlist.");
		expect(error).not.toHaveBeenCalled();
	});

	test("any other failure keeps the generic add error toast", async () => {
		spyOn(reelvault.playlists, "addItem").mockRejectedValue(
			new ReelVaultError(409, "Conflict", { code: "playlists.item_limit_reached" }, ADD_URL),
		);
		const info = spyOn(toast, "info").mockImplementation(() => undefined);
		const error = spyOn(toast, "error").mockImplementation(() => undefined);
		const view = renderButton();

		fireEvent.click(view.getByRole("button", { name: "Add" }));

		await waitFor(() => expect(error).toHaveBeenCalledTimes(1));
		expect(error.mock.calls[0]?.[0]).toBe(m.toast_playlist_item_add_failed());
		expect(info).not.toHaveBeenCalled();
	});
});

/**
 * Reordering names every visible item, so the drag save must carry the whole
 * list — including the items past the first 500-row page of an uncapped
 * default list. The mock pages like the server over 501 rows.
 */
describe("reordering a list longer than one page", () => {
	const ROWS = Array.from({ length: 501 }, (_, index) => ({
		id: `item-${index + 1}`,
		metadataId: `movie-${index + 1}`,
		position: index,
		status: "playable" as const,
		addedAt: "2026-01-01T00:00:00.000Z",
	}));

	test("the reorder sends every visible item id in order", async () => {
		spyOn(reelvault.playlists, "listItems").mockImplementation((_playlistId: string, query: { page?: number; limit?: number }) => {
			const page = query.page ?? 1;
			const limit = query.limit ?? 500;
			const totalPages = Math.ceil(ROWS.length / limit);
			const start = (page - 1) * limit;

			return Promise.resolve({
				data: ROWS.slice(start, start + limit),
				page,
				limit,
				total: ROWS.length,
				totalPages,
				hasMore: page < totalPages,
				hiddenCount: 0,
				counts: { movie: ROWS.length, tv_show: 0 },
			});
		});
		const saved = spyOn(reelvault.playlists, "reorder").mockImplementation(() => Promise.resolve());
		const view = render(
			<QueryClientProvider client={new QueryClient()}>
				<ReorderProbe />
			</QueryClientProvider>,
		);

		await waitFor(() => expect(view.getByRole("button", { name: "Save order (501)" })).toBeTruthy());
		fireEvent.click(view.getByRole("button", { name: "Save order (501)" }));

		await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
		expect(saved.mock.calls[0]?.[1]).toEqual({ itemIds: ROWS.map((row) => row.id) });
	});
});
