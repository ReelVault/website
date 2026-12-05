import { afterAll, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The playbar only advertises fps from player data and only hints judder with a known refresh rate. */
ensureDom();
overwriteGetLocale(() => "en");

const state = { fps: 23.976 as number | undefined, refreshRate: 60 as number | undefined };

await mock.module("@/pages/player/player-context", () => ({
	usePlayerCast: () => ({ isAvailable: false, phase: "idle" }),
	usePlayerInfo: () => ({ duration: 120, mediaFileId: "file-1", metadataId: "meta-1", fps: state.fps }),
	usePlayerTime: () => ({ currentTime: 30, finishTime: "12:00" }),
	usePlayerActions: () => ({ seek: mock(() => Promise.resolve()) }),
	usePlayerMarkers: () => ({ markers: [], activeMarker: null, skipActiveMarker: mock() }),
	usePlayerProgressRanges: () => ({ bufferedRanges: [], transcodedRanges: [], transcodeProgressPercent: null }),
}));

await mock.module("@/pages/player/hooks/use-player-trickplay", () => ({
	usePlayerTrickplay: () => ({ getThumbnailAt: () => ({ found: false }), markSpriteUnavailable: mock() }),
	useTrickplayPrefetch: () => ({ prefetch: mock(), cancel: mock() }),
}));

await mock.module("@/pages/player/hooks/use-player-local-preferences", () => ({
	useSeekStep: () => 15,
	usePreviewMode: () => "filmstrip",
	useTimeLabels: () => ({ elapsed: true, remaining: false, total: true, end: true }),
}));
await mock.module("@/pages/player/hooks/use-display-refresh-rate", () => ({ useDisplayRefreshRate: () => state.refreshRate }));

const { cleanup, render } = await import("@testing-library/react");
const { PlayerProgressBar } = await import("@/pages/player/components/player-progress-bar");

afterAll(() => {
	cleanup();
	unregisterDom();
});

describe("playbar fps", () => {
	test("shows the source fps and a judder hint on a mismatched display", () => {
		const view = render(<PlayerProgressBar />);

		expect(view.container.textContent).toContain("23.976 fps");
		expect(view.container.textContent).toContain("may judder");
		view.unmount();
	});

	test("no fps or refresh rate means no badge and no hint", () => {
		state.fps = undefined;
		const view = render(<PlayerProgressBar />);

		expect(view.container.textContent).not.toContain("fps");
		expect(view.container.textContent).not.toContain("may judder");
		view.unmount();
		state.fps = 23.976;
	});

	test("an exact multiple of the display rate shows fps without a hint", () => {
		state.refreshRate = 120;
		const view = render(<PlayerProgressBar />);

		expect(view.container.textContent).toContain("23.976 fps");
		expect(view.container.textContent).not.toContain("may judder");
		view.unmount();
		state.refreshRate = 60;
	});
});
