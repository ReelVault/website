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
await mock.module("@/pages/player/components/player-feedback-hud", () => ({ showPlayerFeedback: state.feedback }));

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

function press(key: string) {
	fireEvent.keyDown(document.body, { key });
}

describe("TV D-pad seek", () => {
	test("left and right use the stored TV step, not the keyboard step", () => {
		render(<ShortcutsHarness />);

		press("ArrowRight");
		expect(state.seek).toHaveBeenCalledWith(70);

		press("ArrowLeft");
		expect(state.seek).toHaveBeenCalledWith(10);
	});

	test("60-second mode clamps to the media duration", () => {
		state.video.currentTime = 100;
		render(<ShortcutsHarness mode={60} />);

		press("ArrowRight");
		expect(state.seek).toHaveBeenCalledWith(120);
	});

	test("chapter mode moves one chapter per press", () => {
		state.chapters = [
			{ id: "c1", title: "One", startSeconds: 0, endSeconds: 30, index: 0 },
			{ id: "c2", title: "Two", startSeconds: 30, endSeconds: 60, index: 1 },
			{ id: "c3", title: "Three", startSeconds: 60, endSeconds: 90, index: 2 },
		];
		render(<ShortcutsHarness mode="chapter" />);

		press("ArrowRight");
		expect(state.seek).toHaveBeenCalledWith(60);

		press("ArrowLeft");
		expect(state.seek).toHaveBeenCalledWith(30);
	});

	test("keyboard shortcuts keep the 15-second step", () => {
		render(<ShortcutsHarness />);

		press("l");
		expect(state.seek).toHaveBeenCalledWith(55);
	});

	test("on desktop the arrow keys keep the keyboard step", () => {
		state.isTv = false;
		render(<ShortcutsHarness />);

		press("ArrowRight");
		expect(state.seek).toHaveBeenCalledWith(55);
	});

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
