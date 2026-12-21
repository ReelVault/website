import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The skip overlay must keep its existing label and skip target after adding recap replay. */

ensureDom();
overwriteGetLocale(() => "en");

const skipActiveMarker = mock();
let activeMarker: { id: string; type: string; startSeconds: number; endSeconds: number } | null = null;
let canPlay = true;
let isBuffering = false;
let playerError = false;

const playerContextModule = await import("@/pages/player/player-context");
await mock.module("@/pages/player/player-context", () => ({
	...playerContextModule,
	usePlayerMarkers: () => ({ markers: [], activeMarker, skipActiveMarker, replayRecap: mock() }),
	usePlayerNextEpisode: () => ({ nextEpisode: null, isNextEpisodeDismissed: false }),
	usePlayerTime: () => ({ currentTime: 15, finishTime: "02:00" }),
	usePlayerStatus: () => ({ canPlay, isBuffering, playerError, isPaused: false }),
	usePlayerInfo: () => ({ duration: 120, mediaFileId: "file-1", metadataId: "meta-1" }),
}));

const { cleanup, fireEvent, render, within } = await import("@testing-library/react");
const { PlayerMarkerButton } = await import("@/pages/player/components/player-marker-button");

afterEach(() => {
	cleanup();
	activeMarker = null;
	canPlay = true;
	isBuffering = false;
	playerError = false;
	skipActiveMarker.mockClear();
});

describe("skip-marker overlay", () => {
	test("still offers a named Skip Summary button that skips the active recap", () => {
		activeMarker = { id: "recap-1", type: "recap", startSeconds: 10, endSeconds: 40 };
		const view = render(<PlayerMarkerButton />);
		const button = within(view.container).getByRole("button", { name: "Skip Summary" });

		expect(button.getAttribute("aria-label")).toBe("Skip Summary");
		fireEvent.click(button);
		expect(skipActiveMarker).toHaveBeenCalledTimes(1);
	});

	test("stays hidden outside skippable markers and while playback is not ready", () => {
		expect(render(<PlayerMarkerButton />).container.firstChild).toBeNull();

		activeMarker = { id: "highlight-1", type: "highlight", startSeconds: 10, endSeconds: 40 };
		expect(render(<PlayerMarkerButton />).container.firstChild).toBeNull();
		cleanup();

		activeMarker = { id: "recap-1", type: "recap", startSeconds: 10, endSeconds: 40 };
		isBuffering = true;
		expect(render(<PlayerMarkerButton />).container.firstChild).toBeNull();
		cleanup();

		isBuffering = false;
		playerError = true;
		expect(render(<PlayerMarkerButton />).container.firstChild).toBeNull();
	});
});

afterAll(() => {
	unregisterDom();
});
