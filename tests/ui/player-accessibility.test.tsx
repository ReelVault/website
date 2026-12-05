import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { cloneElement, type ReactElement, type ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * Player accessibility contract: every icon-only control is named and exposes its
 * state, discrete changes are announced without following the playhead, and the
 * controls never blur themselves out from under keyboard focus.
 */

// React reads browser event support at load time, so install the DOM first.
ensureDom();
overwriteGetLocale(() => "en");

const VOLUME_NAME = /volume/i;
const playerState = {
	isPaused: false,
	isMuted: false,
	volume: 0.5,
	currentTime: 30,
	duration: 120,
};

// Tooltips are pointer-only decoration; stubbing them keeps the controls' own
// labels and classes under test without asynchronous popup positioning.
function MockTooltip({ children }: { children?: ReactNode }) {
	return <>{children}</>;
}

function MockTooltipContent({ children }: { children?: ReactNode }) {
	return <>{children}</>;
}

function MockTooltipTrigger({
	children,
	render,
	className,
}: {
	children?: ReactNode;
	render?: ReactElement<Record<string, unknown>>;
	className?: string;
}) {
	if (render) {
		const props: Record<string, unknown> = { ...render.props, className };

		return cloneElement(render, props, children);
	}

	return (
		<button type="button" className={className}>
			{children}
		</button>
	);
}

await mock.module("@/components/ui/tooltip", () => ({
	Tooltip: MockTooltip,
	TooltipContent: MockTooltipContent,
	TooltipTrigger: MockTooltipTrigger,
}));

await mock.module("@/pages/player/player-context", () => ({
	usePlayerCast: () => ({ isAvailable: false, phase: "idle" }),
	usePlayerActions: () => ({
		videoRef: { current: { currentTime: 30, paused: false, play: mock(), pause: mock() } },
		seek: mock(() => Promise.resolve()),
		getAbsoluteTime: (time: number) => time,
		setUserPlayIntent: mock(),
		setMuted: mock(),
		setVolume: mock(),
		setPlaybackRate: mock(),
	}),
	usePlayerNextEpisode: () => ({ nextEpisode: null, playNextEpisode: mock() }),
	usePlayerStatus: () => ({ isPaused: playerState.isPaused, playerError: false, canPlay: true, isBuffering: false }),
	usePlayerVolume: () => ({ volume: playerState.volume, isMuted: playerState.isMuted, playbackRate: 1 }),
	usePlayerInfo: () => ({ duration: playerState.duration, mediaFileId: "file-1", metadataId: "meta-1" }),
	usePlayerTime: () => ({ currentTime: playerState.currentTime, finishTime: "12:00" }),
	usePlayerMarkers: () => ({ markers: [], activeMarker: null, skipActiveMarker: mock() }),
	usePlayerProgressRanges: () => ({ bufferedRanges: [], transcodedRanges: [], transcodeProgressPercent: null }),
	usePlayerSettings: () => ({ maxBitrate: undefined, onQualityChange: mock(), onAudioStreamChange: mock(), audioStreams: [] }),
	usePlayerSubtitles: () => ({ subtitles: [], selectedSubtitleId: undefined }),
	usePlayerDiagnosticsToggle: () => ({ isOpen: false, toggle: mock(), close: mock() }),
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

await mock.module("@/pages/player/hooks/use-display-refresh-rate", () => ({
	useDisplayRefreshRate: () => undefined,
}));

const { act, cleanup, fireEvent, render, within } = await import("@testing-library/react");
const { PlayerFooter } = await import("@/pages/player/components/player-footer");
const { PlayerProgressBar } = await import("@/pages/player/components/player-progress-bar");
const { PlayerAnnouncer } = await import("@/pages/player/components/player-announcer");
const { announcePlayerChange } = await import("@/pages/player/components/player-announcer.store");

afterEach(() => {
	cleanup();
	playerState.isPaused = false;
	playerState.isMuted = false;
	playerState.volume = 0.5;
});

describe("player control labels and states", () => {
	test("icon-only controls have accessible names and exposed toggle state", () => {
		const view = render(<PlayerFooter>{null}</PlayerFooter>);
		const buttons = within(view.container);

		const pause = buttons.getByRole("button", { name: "Pause" });
		expect(pause.getAttribute("aria-pressed")).toBe("true");

		const mute = buttons.getByRole("button", { name: "Mute" });
		expect(mute.getAttribute("aria-pressed")).toBe("false");

		const pip = buttons.getByRole("button", { name: "Picture in picture" });
		expect(pip.getAttribute("aria-pressed")).toBe("false");

		const fullscreen = buttons.getByRole("button", { name: "Fullscreen" });
		expect(fullscreen.getAttribute("aria-pressed")).toBe("false");

		for (const button of buttons.getAllByRole("button")) {
			expect(button.getAttribute("aria-label") ?? button.textContent.trim()).toBeTruthy();
		}
	});

	test("sliders expose their numeric and human-readable values", () => {
		const footer = render(<PlayerFooter>{null}</PlayerFooter>);
		const volume = within(footer.container).getByRole("slider", { name: VOLUME_NAME });
		expect(volume.getAttribute("aria-valuenow")).toBe("0.5");
		expect(volume.getAttribute("aria-valuetext")).toBe("Volume: 50%");

		playerState.isMuted = true;
		act(() => footer.rerender(<PlayerFooter>{null}</PlayerFooter>));
		expect(within(footer.container).getByRole("slider", { name: VOLUME_NAME }).getAttribute("aria-valuetext")).toBe("Muted");
		footer.unmount();

		const progress = render(<PlayerProgressBar />);
		const seek = within(progress.container).getByRole("slider", { name: "Playback position" });
		expect(seek.getAttribute("aria-valuenow")).toBe("30");
		expect(seek.getAttribute("aria-valuemax")).toBe("120");
		expect(seek.getAttribute("aria-valuetext")).toBe("00:30 of 02:00");
	});

	test("control buttons advertise a keyboard focus indicator", () => {
		const view = render(<PlayerFooter>{null}</PlayerFooter>);

		for (const button of within(view.container).getAllByRole("button")) {
			expect(button.className).toContain("focus-visible:ring-2");
		}
	});
});

describe("stable keyboard focus", () => {
	test("focus stays on a toggle after it is activated", () => {
		const view = render(<PlayerFooter>{null}</PlayerFooter>);
		const pause = within(view.container).getByRole("button", { name: "Pause" });
		act(() => {
			pause.focus();
			fireEvent.click(pause);
		});

		expect(document.activeElement).toBe(pause);
		playerState.isPaused = true;
		act(() => view.rerender(<PlayerFooter>{null}</PlayerFooter>));
		expect(document.activeElement).toBe(pause);
		expect(within(view.container).getByRole("button", { name: "Play" }).getAttribute("aria-pressed")).toBe("false");
	});
});

describe("screen-reader announcements", () => {
	test("a discrete change is spoken in the live region", () => {
		const view = render(<PlayerAnnouncer />);
		const status = view.getByRole("status");
		expect(status.getAttribute("aria-live")).toBe("polite");

		act(() => announcePlayerChange("Quality changed to HD"));
		expect(status.textContent).toBe("Quality changed to HD");
	});

	test("repeated identical updates in the same tick are not re-announced", () => {
		const view = render(<PlayerAnnouncer />);
		const status = view.getByRole("status");

		act(() => announcePlayerChange("Subtitles changed to English"));
		const span = status.firstElementChild;
		act(() => announcePlayerChange("Subtitles changed to English"));

		expect(status.children.length).toBe(1);
		expect(status.firstElementChild).toBe(span);
	});
});

afterAll(() => {
	unregisterDom();
});
