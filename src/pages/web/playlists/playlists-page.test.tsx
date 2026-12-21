import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let variant: "cached-error" | "cold-error" | "success" = "success";
const playlist = { id: "playlist-1", name: "Favorites", itemCount: 2 };

await mock.module("@/client/hooks/use-playlists", () => ({
	usePlaylists: () => ({
		playlists: variant === "cold-error" ? [] : [playlist],
		data: variant === "cold-error" ? undefined : { data: [playlist] },
		isPending: false,
		isError: variant !== "success",
		error: variant === "success" ? null : new Error("playlists read failed"),
		refetch: () => Promise.resolve(),
	}),
}));

function PlaylistNameDialogStub() {
	return null;
}
function PlaylistListCardStub({ playlist: item }: { playlist: { name: string } }) {
	return <div>{item.name}</div>;
}

await mock.module("@/hooks/use-page-title", () => ({ usePageTitle: () => undefined }));
await mock.module("@/components/playlist-name-dialog", () => ({ PlaylistNameDialog: PlaylistNameDialogStub }));
await mock.module("@/pages/web/playlists/components/playlist-list-card", () => ({
	PlaylistListCard: PlaylistListCardStub,
}));

const { cleanup, render } = await import("@testing-library/react");
const { default: PlaylistsPage } = await import("@/pages/web/playlists/playlists-page");

afterEach(() => {
	cleanup();
	variant = "success";
});
afterAll(() => mock.restore());
registerDomSuite();

describe("playlists page", () => {
	test("a failed refetch keeps the cached playlist grid", () => {
		variant = "cached-error";
		const view = render(<PlaylistsPage />);

		expect(view.getByText("Favorites")).toBeTruthy();
		expect(view.queryByText("Could not fetch the playlists.")).toBeNull();
	});

	test("a cold failure without cached data shows the error state", () => {
		variant = "cold-error";
		const view = render(<PlaylistsPage />);

		expect(view.getByText("Could not fetch the playlists.")).toBeTruthy();
		expect(view.queryByText("Favorites")).toBeNull();
	});
});
