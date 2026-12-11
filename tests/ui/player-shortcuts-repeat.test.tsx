import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { PlayerActionsValue } from "@/pages/player/player-context";
import { ensureDom } from "./register-dom";

/** Holding a toggle shortcut acts once; holding a seek or volume key keeps acting. */
ensureDom();

const state = {
	setMuted: mock((_muted: boolean) => undefined),
	seek: mock((_time: number) => Promise.resolve()),
	video: Object.assign(document.createElement("video"), { currentTime: 40 }),
};

await mock.module("@/utils/tv-device", () => ({ isTvDevice: () => false }));
await mock.module("@/pages/player/components/player-feedback-hud.store", () => ({ showPlayerFeedback: mock() }));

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
	setMuted: state.setMuted,
	setPlaybackRate: mock(),
	reconnectAfterSessionExpiry: mock(() => Promise.resolve()),
	handleSessionTerminated: mock(),
};

function ShortcutsHarness() {
	usePlayerShortcuts({
		actions,
		duration: 120,
		volume: 0.5,
		isMuted: false,
		subtitles: [],
		selectedSubtitleId: undefined,
		setSelectedSubtitleId: mock(),
		seekStep: 15,
		tvSeekMode: 30,
		chapters: [],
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
	state.setMuted.mockClear();
	state.seek.mockClear();
});

describe("player shortcuts while a key is held", () => {
	test("a held M mutes once", () => {
		render(<ShortcutsHarness />);

		fireEvent.keyDown(window, { key: "m" });
		fireEvent.keyDown(window, { key: "m", repeat: true });
		fireEvent.keyDown(window, { key: "m", repeat: true });

		expect(state.setMuted).toHaveBeenCalledTimes(1);
	});

	test("a held right arrow keeps seeking", () => {
		render(<ShortcutsHarness />);

		fireEvent.keyDown(window, { key: "ArrowRight" });
		fireEvent.keyDown(window, { key: "ArrowRight", repeat: true });

		expect(state.seek).toHaveBeenCalledTimes(2);
	});
});
