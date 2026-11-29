import { afterEach, describe, expect, mock, test } from "bun:test";
import type { TimeLabels } from "@/pages/player/utils/player-time-labels";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom } from "./register-dom";

/** Time labels are configurable slots with screen-reader-friendly names. */
ensureDom();
overwriteGetLocale(() => "en");

const defaultLabels: TimeLabels = { elapsed: true, remaining: false, total: true, end: true };
const state = { labels: defaultLabels };

await mock.module("@/pages/player/player-context", () => ({
	usePlayerInfo: () => ({ duration: 3725, mediaFileId: "file-1", metadataId: "meta-1", chapters: [] }),
	usePlayerTime: () => ({ currentTime: 65, finishTime: "14:30" }),
	usePlayerActions: () => ({ seek: mock(() => Promise.resolve()), videoRef: { current: null } }),
	usePlayerMarkers: () => ({ markers: [], activeMarker: null, skipActiveMarker: mock() }),
	usePlayerProgressRanges: () => ({ bufferedRanges: [], transcodedRanges: [], transcodeProgressPercent: null }),
}));

await mock.module("@/pages/player/hooks/use-player-local-preferences", () => ({
	useSeekStep: () => 15,
	usePreviewMode: () => "filmstrip",
	useTimeLabels: () => state.labels,
}));

await mock.module("@/pages/player/hooks/use-player-trickplay", () => ({
	usePlayerTrickplay: () => ({ getThumbnailAt: () => ({ found: false }), markSpriteUnavailable: mock() }),
	useTrickplayPrefetch: () => ({ prefetch: mock(), cancel: mock() }),
}));

await mock.module("@/pages/player/hooks/use-display-refresh-rate", () => ({ useDisplayRefreshRate: () => undefined }));

const { cleanup, render } = await import("@testing-library/react");
const { PlayerProgressBar } = await import("@/pages/player/components/player-progress-bar");

afterEach(() => {
	cleanup();
	state.labels = defaultLabels;
});

describe("time labels around the playbar", () => {
	test("defaults show elapsed, total and the finishing clock", () => {
		const view = render(<PlayerProgressBar />);
		const text = view.container.textContent;

		expect(text).toContain("0:01:05");
		expect(text).toContain("1:02:05");
		expect(text).toContain("14:30");
		expect(text).not.toContain("1:01:00");
		expect(view.container.querySelector(".sr-only")?.textContent).toBe("Elapsed: 0:01:05");
		view.unmount();
	});

	test("swapping slots changes both visible and accessible labels", () => {
		state.labels = { elapsed: false, remaining: true, total: false, end: false };
		const view = render(<PlayerProgressBar />);
		const text = view.container.textContent;
		const accessible = [...view.container.querySelectorAll(".sr-only")].map((node) => node.textContent);

		expect(text).toContain("1:01:00");
		expect(text).not.toContain("0:01:05");
		expect(text).not.toContain("1:02:05");
		expect(text).not.toContain("14:30");
		expect(accessible).toEqual(["Remaining: 1:01:00"]);
		view.unmount();
	});

	test("all slots off leaves the label row empty", () => {
		state.labels = { elapsed: false, remaining: false, total: false, end: false };
		const view = render(<PlayerProgressBar />);

		expect(view.container.querySelectorAll(".sr-only").length).toBe(0);
		expect(view.container.querySelector('[aria-label="Playback position"]')).not.toBeNull();
		view.unmount();
	});
});
