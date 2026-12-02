import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { MediaFileChapter } from "@reelvault/sdk/client";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { PlayerActionsValue } from "@/pages/player/player-context";
import type { TvSeekMode } from "@/pages/player/utils/player-preferences.storage";
import { ensureDom } from "./register-dom";

/** D-pad seeks on TV use the TV mode; keyboard shortcuts keep their own step. */
ensureDom();

const state = {
	isTv: true,
	mode: 30 as TvSeekMode,
	chapters: [] as MediaFileChapter[],
	seek: mock((_time: number) => Promise.resolve()),
	moveFocus: mock(),
	feedback: mock(),
	video: Object.assign(document.createElement("video"), { currentTime: 40 }),
};

await mock.module("@/utils/tv-device", () => ({ isTvDevice: () => state.isTv }));
await mock.module("@/lib/spatial-navigation", () => ({ moveFocus: state.moveFocus }));
await mock.module("@/pages/player/components/player-feedback-hud.store", () => ({ showPlayerFeedback: state.feedback }));

const { usePlayerShortcuts } = await import("@/pages/player/hooks/use-player-shortcuts");

const actions: PlayerActionsValue = {
	videoRef: { current: state.video },
	hlsRef: { current: null },
	userPlayIntentRef: { current: false },
	setUserPlayIntent: mock(),
	seek: state.seek,
	restorePlaybackPosition: mock(),
	isPlaybackHeld: () => false,
	syncPlaybackProgress: mock(() => Promise.resolve()),
	onMediaEnd: mock(),
	updatePlaybackTime: mock(),
	getAbsoluteTime: (time: number) => time,
	refreshBufferedRanges: mock(),
	setCanPlay: mock(),
	setIsBuffering: mock(),
	setIsPaused: mock(),
	setPlayerError: mock(),
	setVolume: mock(),
	setMuted: mock(),
	setPlaybackRate: mock(),
	reconnectAfterSessionExpiry: mock(() => Promise.resolve()),
	handleSessionTerminated: mock(),
};

function ShortcutsHarness({ mode = state.mode, chapters = state.chapters }: { mode?: TvSeekMode; chapters?: MediaFileChapter[] }) {
	usePlayerShortcuts({
		actions,
		duration: 120,
		volume: 0.5,
		isMuted: false,
		subtitles: [],
		selectedSubtitleId: undefined,
		setSelectedSubtitleId: mock(),
		seekStep: 15,
		tvSeekMode: mode,
		chapters,
		toggleDiagnostics: mock(),
		hasNextEpisode: false,
		playNextEpisode: mock(),
		onOpenShortcuts: mock(),
	});

	return null;
}

const originalHasFocus = document.hasFocus.bind(document);
document.hasFocus = () => true;
Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });

afterAll(() => {
	document.hasFocus = originalHasFocus;
});

afterEach(() => {
	cleanup();
	state.isTv = true;
	state.mode = 30;
	state.chapters = [];
	state.video.currentTime = 40;
	state.seek.mockClear();
	state.moveFocus.mockClear();
	state.feedback.mockClear();
});

describe("TV D-pad seek", () => {
	// Seek step values are owned by tests/player-tv-seek.test.ts; this file only
	// verifies the shortcut layer routes a press to focus movement or to seek.
	test("focus inside the controls moves focus instead of seeking", () => {
		const view = render(
			<div data-player-chrome>
				<ShortcutsHarness />
			</div>,
		);
		const controls = view.container.querySelector("[data-player-chrome]") as HTMLElement;

		fireEvent.keyDown(controls, { key: "ArrowRight" });
		expect(state.moveFocus).toHaveBeenCalledWith("right");
		expect(state.seek).not.toHaveBeenCalled();
	});
});
