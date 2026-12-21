import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Admin refresh buttons keep an accessible name when their labels collapse below the sm breakpoint. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { AdminRefreshButtons } = await import("@/components/media-files/media-files-admin-actions");

afterEach(cleanup);

afterAll(() => {
	unregisterDom();
});

const noop = (): void => undefined;

function buttons(scope: { episodeId?: string; metadataId?: string }) {
	return render(
		<AdminRefreshButtons
			{...scope}
			isRefreshingEpisode={false}
			isRefreshingEpisodeImage={false}
			isRefreshingMetadata={false}
			isRefreshingImages={false}
			onRefreshEpisode={noop}
			onRefreshEpisodeImage={noop}
			onRefreshMetadata={noop}
			onRefreshImages={noop}
		/>,
	);
}

describe("AdminRefreshButtons accessible names", () => {
	test("episode buttons are named by their collapsed labels", () => {
		const view = buttons({ episodeId: "episode-1" });

		expect(view.getByRole("button", { name: m.components_media_files_refresh_episode() })).toBeTruthy();
		expect(view.getByRole("button", { name: m.components_media_files_download_thumbnail() })).toBeTruthy();
	});

	test("metadata buttons are named by their collapsed labels", () => {
		const view = buttons({ metadataId: "metadata-1" });

		expect(view.getByRole("button", { name: m.components_metadata_card_refresh_metadata() })).toBeTruthy();
		expect(view.getByRole("button", { name: m.components_media_files_fetch_graphics() })).toBeTruthy();
	});
});
