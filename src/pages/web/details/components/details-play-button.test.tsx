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
		const view = render(<DetailsPlayButton decision={{ allowed: false, code: "play.no_files" }} />);
		const button = view.getByRole("button") as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		expect(button.getAttribute("title")).toBe("No media files");
		const describedBy = button.getAttribute("aria-describedby") as string;
		expect(describedBy).toBeTruthy();
		expect(view.container.querySelector(`[id="${describedBy}"]`)?.textContent).toBe("No media files");
		expect(view.getByText("No media files")).toBeTruthy();
	});

	test("an allowed play decision keeps the player link", () => {
		const view = render(<DetailsPlayButton decision={{ allowed: true }} suggestion={{ type: "new", mediaFileId: "file-1" }} />);
		const link = view.getByRole("link");
		expect(link.getAttribute("href")).toBe("/player/file-1");
	});

	test("the server suggestion resume point travels to the player", () => {
		const view = render(
			<DetailsPlayButton
				decision={{ allowed: true }}
				suggestion={{ type: "continue", mediaFileId: "file-1", resumePositionSeconds: 45 }}
			/>,
		);
		const link = view.getByRole("link");
		expect(link.getAttribute("href")).toBe("/player/file-1?resume=45");
	});

	test("an allowed decision with a pending suggestion renders nothing yet", () => {
		const view = render(<DetailsPlayButton decision={{ allowed: true }} suggestionState="pending" />);
		expect(view.container.textContent).toBe("");
		expect(view.queryByRole("button")).toBeNull();
		expect(view.queryByRole("link")).toBeNull();
	});

	test("an allowed decision settled without a suggestion disables play with the no-file reason", () => {
		const view = render(<DetailsPlayButton decision={{ allowed: true }} suggestion={null} suggestionState="ready" />);
		const button = view.getByRole("button") as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		expect(button.getAttribute("title")).toBe("No playable file is available for this title.");
		const describedBy = button.getAttribute("aria-describedby") as string;
		expect(describedBy).toBeTruthy();
		expect(view.container.querySelector(`[id="${describedBy}"]`)?.textContent).toBe("No playable file is available for this title.");
		expect(view.getByText("No playable file is available for this title.")).toBeTruthy();
	});

	test("an allowed decision with a failed suggestion read disables play with the connection reason", () => {
		const view = render(<DetailsPlayButton decision={{ allowed: true }} suggestionState="failed" />);
		const button = view.getByRole("button") as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		expect(button.getAttribute("title")).toBe("Check the connection and try again.");
		const describedBy = button.getAttribute("aria-describedby") as string;
		expect(describedBy).toBeTruthy();
		expect(view.container.querySelector(`[id="${describedBy}"]`)?.textContent).toBe("Check the connection and try again.");
		expect(view.getByText("Check the connection and try again.")).toBeTruthy();
	});
});
