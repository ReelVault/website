import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type { MediaFileChapter } from "@reelvault/sdk/client";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { PlayerActionsValue } from "@/pages/player/player-context";
import type { TvSeekMode } from "@/pages/player/utils/player-preferences.storage";
import { ensureDom } from "@/test-utils/register-dom";

/** D-pad seeks on TV use the TV mode; keyboard shortcuts keep their own step. */
ensureDom();

const state = {
	isTv: true,
	setMuted: mock((_muted: boolean) => undefined),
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
	setMuted: state.setMuted,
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

const openDialogs: HTMLElement[] = [];

/** Appends a fake open Base UI dialog popup to the document for the modal guard. */
function openDialog(nonmodal: boolean): void {
	const dialog = document.createElement("div");
	dialog.setAttribute("role", "dialog");
	dialog.setAttribute("data-state", "open");
	if (nonmodal) dialog.setAttribute("data-player-nonmodal", "true");
	document.body.appendChild(dialog);
	openDialogs.push(dialog);
}

afterEach(() => {
	cleanup();
	for (const dialog of openDialogs) dialog.remove();
	openDialogs.length = 0;
	state.isTv = true;
	state.mode = 30;
	state.chapters = [];
	state.video.currentTime = 40;
	state.setMuted.mockClear();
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

/** Holding a toggle shortcut acts once; holding a seek or volume key keeps acting. */
describe("player-shortcuts-repeat", () => {
	beforeEach(() => {
		state.isTv = false;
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
});

/** The non-modal equalizer drawer must not swallow playback shortcuts; a modal dialog still does. */
describe("player shortcuts with an open dialog", () => {
	beforeEach(() => {
		state.isTv = false;
	});

	test("shortcuts reach the controller while only the equalizer drawer is open", () => {
		render(<ShortcutsHarness />);
		openDialog(true);

		fireEvent.keyDown(window, { key: "m" });

		expect(state.setMuted).toHaveBeenCalledTimes(1);
	});

	test("an open modal dialog still blocks shortcuts", () => {
		render(<ShortcutsHarness />);
		openDialog(false);

		fireEvent.keyDown(window, { key: "m" });

		expect(state.setMuted).not.toHaveBeenCalled();
	});

	test("a modal dialog blocks shortcuts even beside the equalizer drawer", () => {
		render(<ShortcutsHarness />);
		openDialog(true);
		openDialog(false);

		fireEvent.keyDown(window, { key: "m" });

		expect(state.setMuted).not.toHaveBeenCalled();
	});
});
