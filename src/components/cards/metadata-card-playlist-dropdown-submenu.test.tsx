import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { MouseEventHandler, ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let failed = false;
let emptyCached = false;
let refetches = 0;

await mock.module("@/client/hooks/use-playlists", () => ({
	usePlaylists: () => ({
		playlists: [],
		hasData: failed ? emptyCached : true,
		isPending: false,
		isError: failed,
		refetch: () => {
			refetches += 1;
			return Promise.resolve();
		},
	}),
	useAddPlaylistItem: () => ({ mutate: () => undefined, isPending: false }),
}));

function Passthrough({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}
function ItemStub({
	children,
	onClick,
	disabled,
}: {
	children?: ReactNode;
	onClick?: MouseEventHandler<HTMLButtonElement>;
	disabled?: boolean;
}) {
	return (
		<button type="button" onClick={onClick} disabled={disabled}>
			{children}
		</button>
	);
}

await mock.module("@/components/ui/dropdown-menu", () => ({
	DropdownMenuSub: Passthrough,
	DropdownMenuSubTrigger: Passthrough,
	DropdownMenuSubContent: Passthrough,
	DropdownMenuItem: ItemStub,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { MetadataCardPlaylistDropdownSubmenu } = await import("@/components/cards/metadata-card-playlist-dropdown-submenu");

afterEach(() => {
	cleanup();
	failed = false;
	emptyCached = false;
	refetches = 0;
});
afterAll(() => mock.restore());
registerDomSuite();

describe("metadata card playlist submenu", () => {
	test("a failed playlists read offers a retry instead of claiming there are none", () => {
		failed = true;
		const view = render(<MetadataCardPlaylistDropdownSubmenu metadataId="title-1" />);

		expect(view.getByText("Could not fetch the playlists.")).toBeTruthy();
		expect(view.queryByText("You have no playlists yet")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetches).toBe(1);
	});

	test("an empty cached answer keeps the no-playlists hint when a refetch fails", () => {
		failed = true;
		emptyCached = true;
		const view = render(<MetadataCardPlaylistDropdownSubmenu metadataId="title-1" />);

		expect(view.getByText("You have no playlists yet")).toBeTruthy();
		expect(view.queryByText("Could not fetch the playlists.")).toBeNull();
	});

	test("a successful empty read keeps the no-playlists hint", () => {
		const view = render(<MetadataCardPlaylistDropdownSubmenu metadataId="title-1" />);

		expect(view.getByText("You have no playlists yet")).toBeTruthy();
	});
});
