import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { cleanup, render } from "@testing-library/react";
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

const { DetailsPlayButton } = await import("@/pages/web/details/components/details-play-button");

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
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
