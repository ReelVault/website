import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { ResourceActions } from "@reelvault/sdk";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** Details actions are rendered from the server decision, never from the user's role. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

interface MockLinkProps {
	to: string;
	params?: { id: string };
	children: ReactNode;
}

function MockLink({ to, params, children, ...props }: MockLinkProps) {
	return (
		<a href={params?.id ? to.replace("$id", params.id) : to} {...props}>
			{children}
		</a>
	);
}

function MockPluginSlotHost() {
	return null;
}

await mock.module("@tanstack/react-router", () => ({ Link: MockLink }));
await mock.module("@/client/hooks/use-me-playback", () => ({ usePlaybackMutations: () => ({ resetProgress: mock() }) }));
await mock.module("@/plugin-host/slot-host.lazy", () => ({ PluginSlotHost: MockPluginSlotHost }));

const { DetailsHeaderMenuContent } = await import("@/pages/web/details/components/details-header-menu");
const { DetailsPlayButton } = await import("@/pages/web/details/components/details-play-button");

const ADMIN_ACTIONS: ResourceActions = {
	play: { allowed: true },
	download: { allowed: true },
	edit: { allowed: true },
	delete: { allowed: true },
	refresh: { allowed: true },
	identify: { allowed: true },
	manage: { allowed: true },
};

const REGULAR_USER_ACTIONS: ResourceActions = {
	play: { allowed: false, reason: "play.no_files" },
	download: { allowed: false, reason: "download.disabled" },
	edit: { allowed: false, reason: "permission.denied" },
	delete: { allowed: false, reason: "permission.denied" },
	refresh: { allowed: false, reason: "permission.denied" },
	identify: { allowed: false, reason: "permission.denied" },
	manage: { allowed: false, reason: "permission.denied" },
};

function renderMenu(actions: ResourceActions) {
	return render(
		<DropdownMenu>
			<DetailsHeaderMenuContent
				metadataId="title-1"
				playableMediaFileId="file-1"
				actions={actions}
				onCopyLink={() => undefined}
				onDownloadOpen={() => undefined}
				onRefreshMetadata={() => undefined}
				onRefreshImages={() => undefined}
				onIdentifyOpen={() => undefined}
				onCopyId={() => undefined}
			/>
		</DropdownMenu>,
	);
}

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("details header menu", () => {
	test("admin actions show the edit link and an enabled download item", () => {
		const view = renderMenu(ADMIN_ACTIONS);
		expect(view.container.textContent).toContain("Administrator tools");

		expect(view.container.querySelector('a[href="/admin/metadata/title-1"]')).not.toBeNull();
		expect(view.container.textContent).toContain("Edit");
		expect(view.container.querySelector('[title="Download video for offline use"][data-disabled]')).toBeNull();
	});

	test("a regular user has no admin tools and sees download disabled with its reason", () => {
		const view = renderMenu(REGULAR_USER_ACTIONS);
		expect(view.container.textContent).toContain("Download video offline");

		expect(view.container.textContent).not.toContain("Administrator tools");
		expect(view.container.textContent).not.toContain("Edit");
		expect(view.container.querySelector('[title="Downloads are turned off on this server."][data-disabled]')).not.toBeNull();
	});
});

describe("details play button", () => {
	test("play is disabled with the no-files reason when the server refuses it", () => {
		const view = render(<DetailsPlayButton decision={{ allowed: false, reason: "play.no_files" }} />);
		const button = view.getByRole("button") as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		expect(button.getAttribute("title")).toBe("No media files");
	});

	test("an allowed play decision keeps the player link", () => {
		const view = render(<DetailsPlayButton decision={{ allowed: true }} suggestion={{ type: "new", mediaFileId: "file-1" }} />);
		const link = view.getByRole("link");
		expect(link.getAttribute("href")).toBe("/player/file-1");
	});
});
