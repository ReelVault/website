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
const { useAddPlaylistItem } = await import("@/client/hooks/use-playlists");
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
