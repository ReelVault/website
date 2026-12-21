import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ResourceActions } from "@reelvault/sdk";
import { cleanup, render } from "@testing-library/react";

import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** Details actions are rendered from the server decision, never from the user's role. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

function MockPluginSlotHost() {
	return null;
}

await mockRouter();
await mock.module("@/client/hooks/use-me-playback", () => ({ usePlaybackMutations: () => ({ resetProgress: mock() }) }));
await mock.module("@/plugin-host/slot-host.lazy", () => ({ PluginSlotHost: MockPluginSlotHost }));

const { DetailsHeaderMenuContent } = await import("@/pages/web/details/components/details-header-menu-content");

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
	play: { allowed: false, code: "play.no_files" },
	download: { allowed: false, code: "download.disabled" },
	edit: { allowed: false, code: "permission.denied" },
	delete: { allowed: false, code: "permission.denied" },
	refresh: { allowed: false, code: "permission.denied" },
	identify: { allowed: false, code: "permission.denied" },
	manage: { allowed: false, code: "permission.denied" },
};

function renderMenu(
	actions: ResourceActions,
	playableMediaFileId: string | null = "file-1",
	suggestionState?: "pending" | "failed" | "ready",
	isRefreshingImages = false,
) {
	return render(
		<DropdownMenu>
			<DetailsHeaderMenuContent
				metadataId="title-1"
				playableMediaFileId={playableMediaFileId ?? undefined}
				suggestionState={suggestionState}
				actions={actions}
				onCopyLink={() => undefined}
				onDownloadOpen={() => undefined}
				onRefreshMetadata={() => undefined}
				onRefreshImages={() => undefined}
				isRefreshingImages={isRefreshingImages}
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
		expect(view.getByText("Downloads are turned off on this server.")).toBeTruthy();
	});

	test("an allowed download settled without a playable file disables the item with the no-file reason", () => {
		const view = renderMenu(ADMIN_ACTIONS, null, "ready");
		expect(view.container.querySelector('[title="This title has no file to download."][data-disabled]')).not.toBeNull();
		expect(view.getByText("This title has no file to download.")).toBeTruthy();
	});

	test("a running artwork refresh disables the force-artwork item", () => {
		const view = renderMenu(ADMIN_ACTIONS, "file-1", undefined, true);

		expect(view.getByText("Force artwork download").closest("[data-disabled]")).not.toBeNull();
	});

	test("an allowed download with a failed suggestion read disables the item with the connection reason", () => {
		const view = renderMenu(ADMIN_ACTIONS, null, "failed");
		expect(view.container.querySelector('[title="Check the connection and try again."][data-disabled]')).not.toBeNull();
		expect(view.getByText("Check the connection and try again.")).toBeTruthy();
	});
});
