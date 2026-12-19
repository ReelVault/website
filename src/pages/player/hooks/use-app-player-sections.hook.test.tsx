import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { act, cleanup, renderHook } from "@testing-library/react";
import type Hls from "hls.js";
import type { RefObject } from "react";
import { useControlsVisibility, useHlsMediaInitialization, useNativeVideoEvents } from "@/pages/player/hooks/use-app-player-sections.hook";
import type { PlayerActionsValue } from "@/pages/player/player-context";
import { createHlsRecoveryState } from "@/pages/player/utils/hls-recovery-policy";
import { ensureDom } from "@/test-utils/register-dom";

/** The overlay hides by itself 3 s after playback starts or resumes, without any mouse movement. */
ensureDom();

const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
let timers: Array<{ id: number; fn: () => void; ms: number }> = [];
let nextId = 1;

beforeEach(() => {
	timers = [];
	nextId = 1;
	globalThis.setTimeout = ((fn: () => void, ms: number) => {
		const id = nextId++;
		timers.push({ id, fn, ms });

		return id;
	}) as unknown as typeof setTimeout;
	globalThis.clearTimeout = ((id: number) => {
		timers = timers.filter((timer) => timer.id !== id);
	}) as unknown as typeof clearTimeout;
});

afterEach(() => {
	cleanup();
	globalThis.setTimeout = realSetTimeout;
	globalThis.clearTimeout = realClearTimeout;
});

// The cooldown is 3 s, measured from the last activity, so a fired delay can be a few ms short.
const isHideTimer = (ms: number) => ms > 2000 && ms <= 3000;

const fireHideTimer = () => {
	const timer = timers.find((entry) => isHideTimer(entry.ms));
	if (!timer) throw new Error("no hide timer armed");
	act(() => timer.fn());
};

describe("player controls auto-hide", () => {
	test("a paused player keeps the controls and resuming hides them after the cooldown", () => {
		const { result, rerender } = renderHook(({ paused }) => useControlsVisibility(paused, false, false), {
			initialProps: { paused: true },
		});
		expect(result.current.effectiveControlsVisible).toBe(true);

		rerender({ paused: false });
		expect(result.current.effectiveControlsVisible).toBe(true);
		fireHideTimer();
		expect(result.current.effectiveControlsVisible).toBe(false);
	});

	test("pause by click then resume by click without moving the mouse still hides", () => {
		const { result, rerender } = renderHook(({ paused }) => useControlsVisibility(paused, false, false), {
			initialProps: { paused: false },
		});
		act(() => result.current.showControls());
		fireHideTimer();
		expect(result.current.effectiveControlsVisible).toBe(false);

		// The click handler of the paused render calls showControls() as playback resumes.
		rerender({ paused: true });
		const staleShow = result.current.showControls;
		rerender({ paused: false });
		act(() => staleShow());
		fireHideTimer();
		expect(result.current.effectiveControlsVisible).toBe(false);
	});

	test("an open shortcuts dialog holds the controls", () => {
		const { result } = renderHook(() => useControlsVisibility(false, true, false));
		act(() => result.current.showControls());
		expect(timers.some((timer) => isHideTimer(timer.ms))).toBe(false);
		expect(result.current.effectiveControlsVisible).toBe(true);
	});

	test("hovering the controls stops the timer until the next activity", () => {
		const { result } = renderHook(() => useControlsVisibility(false, false, false));
		act(() => result.current.showControls());
		act(() => result.current.keepControlsVisible());
		expect(timers.some((timer) => isHideTimer(timer.ms))).toBe(false);
		act(() => result.current.showControls());
		expect(timers.some((timer) => isHideTimer(timer.ms))).toBe(true);
	});
});

/** Records the Hls lifecycle the initialization hook drives: constructions, attaches, loads, destroys. */
class FakeHls {
	static instances: FakeHls[] = [];
	static isSupported = () => true;
	static Events = { ERROR: "hlsError" };
	static ErrorTypes = { NETWORK_ERROR: "networkError", MEDIA_ERROR: "mediaError" };
	static ErrorDetails = { BUFFER_STALLED_ERROR: "bufferStalledError" };

	bandwidthEstimate = 0;
	attachedTo: unknown = null;
	loadedUrls: string[] = [];
	stopLoadCalls = 0;
	destroyed = false;

	constructor() {
		FakeHls.instances.push(this);
	}

	on = () => undefined;
	off = () => undefined;
	startLoad = () => undefined;
	recoverMediaError = () => undefined;
	swapAudioCodec = () => undefined;
	attachMedia = (media: unknown) => {
		this.attachedTo = media;
	};
	loadSource = (url: string) => {
		this.loadedUrls.push(url);
	};
	stopLoad = () => {
		this.stopLoadCalls += 1;
	};
	destroy = () => {
		this.destroyed = true;
	};
}

describe("hls media initialization lifecycle", () => {
	test("a playlist change destroys the old instance and builds a fresh one for the new source", () => {
		FakeHls.instances = [];

		const video = {
			paused: true,
			currentTime: 0,
			pause: () => undefined,
			removeAttribute: () => undefined,
			load: () => undefined,
			canPlayType: () => "",
		} as unknown as HTMLVideoElement;
		const hlsRef: RefObject<Hls | null> = { current: null };
		const actionsRef = {
			current: {
				videoRef: { current: video },
				hlsRef,
				setPlayerError: () => undefined,
				handleSessionTerminated: () => undefined,
				reconnectAfterSessionExpiry: () => undefined,
			},
		} as unknown as RefObject<PlayerActionsValue>;
		const playerSettingsRef = { current: { onQualityChange: () => undefined } };
		const hlsRecoveryStateRef = { current: createHlsRecoveryState() };
		const wasPlayingBeforeReloadRef = { current: false };
		const hlsModule = { cls: FakeHls as unknown as typeof Hls };

		const { rerender, unmount } = renderHook(
			({ playlistUrl }) =>
				useHlsMediaInitialization({
					hlsModule,
					playlistUrl,
					sessionId: "session-1",
					actionsRef,
					playerSettingsRef,
					hlsRecoveryStateRef,
					wasPlayingBeforeReloadRef,
				}),
			{ initialProps: { playlistUrl: "https://example.test/one.m3u8" } },
		);

		expect(FakeHls.instances).toHaveLength(1);
		expect(FakeHls.instances[0]?.loadedUrls).toEqual(["https://example.test/one.m3u8"]);
		expect(FakeHls.instances[0]?.attachedTo).toBe(video);
		expect(hlsRef.current).toBe(FakeHls.instances[0] as unknown as Hls);

		rerender({ playlistUrl: "https://example.test/two.m3u8" });

		// Destroy-create: the previous instance is gone, a fresh one owns the new playlist.
		expect(FakeHls.instances).toHaveLength(2);
		expect(FakeHls.instances[0]?.destroyed).toBe(true);
		expect(FakeHls.instances[1]?.destroyed).toBe(false);
		expect(FakeHls.instances[1]?.loadedUrls).toEqual(["https://example.test/two.m3u8"]);
		expect(FakeHls.instances[1]?.attachedTo).toBe(video);
		expect(hlsRef.current).toBe(FakeHls.instances[1] as unknown as Hls);
		// A fresh instance has nothing loading yet, so stopLoad must never be spent on it.
		expect(FakeHls.instances.map((instance) => instance.stopLoadCalls)).toEqual([0, 0]);

		unmount();

		expect(FakeHls.instances[1]?.destroyed).toBe(true);
		expect(hlsRef.current).toBeNull();
	});
});

function createNativeVideoHarness() {
	const listeners = new Map<string, Set<() => void>>();
	const video = {
		paused: false,
		currentTime: 0,
		volume: 1,
		muted: false,
		playbackRate: 1,
		addEventListener: (type: string, listener: () => void) => {
			const registered = listeners.get(type) ?? new Set<() => void>();
			registered.add(listener);
			listeners.set(type, registered);
		},
		removeEventListener: (type: string, listener: () => void) => {
			listeners.get(type)?.delete(listener);
		},
	};
	const dispatch = (type: string) => {
		for (const listener of listeners.get(type) ?? []) listener();
	};
	const actions = {
		videoRef: { current: video as unknown as HTMLVideoElement },
		hlsRef: { current: null },
		setCanPlay: mock((_canPlay: boolean) => undefined),
		restorePlaybackPosition: mock(() => undefined),
		isPlaybackHeld: () => false,
		setIsBuffering: mock((_isBuffering: boolean) => undefined),
		setIsPaused: mock((_isPaused: boolean) => undefined),
		setPlayerError: mock((_error: boolean) => undefined),
		updatePlaybackTime: mock((_time: number) => undefined),
		refreshBufferedRanges: mock(() => undefined),
		syncPlaybackProgress: mock(() => Promise.resolve()),
		onMediaEnd: mock(() => undefined),
		setVolume: mock((_volume: number) => undefined),
		setMuted: mock((_muted: boolean) => undefined),
		setPlaybackRate: mock((_rate: number) => undefined),
		handleSessionTerminated: mock(() => undefined),
		reconnectAfterSessionExpiry: mock(() => Promise.resolve()),
	} as unknown as PlayerActionsValue;
	const actionsRef: RefObject<PlayerActionsValue> = { current: actions };
	const statusRef: RefObject<{ volume: number }> = { current: { volume: 1 } };
	const hlsRecoveryStateRef = { current: createHlsRecoveryState() };
	const wasPlayingBeforeReloadRef = { current: false };

	renderHook(() => useNativeVideoEvents({ actionsRef, statusRef, hlsRecoveryStateRef, wasPlayingBeforeReloadRef }));

	return { actions, dispatch };
}

const WATCHDOG_MS = 90_000;

describe("player buffering watchdog", () => {
	test("the watchdog window stays long enough for a long seek", () => {
		const { dispatch } = createNativeVideoHarness();

		act(() => dispatch("waiting"));

		expect(timers.some((timer) => timer.ms === 30_000)).toBe(false);
		expect(timers.some((timer) => timer.ms === WATCHDOG_MS)).toBe(true);
	});

	test("a stalled stream that makes no progress surfaces the playback error and stops buffering", () => {
		const { actions, dispatch } = createNativeVideoHarness();

		act(() => dispatch("waiting"));
		expect(actions.setIsBuffering).toHaveBeenLastCalledWith(true);
		const watchdog = timers.find((timer) => timer.ms === WATCHDOG_MS);
		if (!watchdog) throw new Error("no buffering watchdog armed");

		act(() => watchdog.fn());

		expect(actions.setPlayerError).toHaveBeenCalledWith(true);
		expect(actions.setIsBuffering).toHaveBeenLastCalledWith(false);
	});

	test("download or playhead progress postpones the watchdog while the stream is still buffering", () => {
		const { actions, dispatch } = createNativeVideoHarness();

		act(() => dispatch("waiting"));
		const firstTimer = timers.find((timer) => timer.ms === WATCHDOG_MS);
		if (!firstTimer) throw new Error("no buffering watchdog armed");

		act(() => dispatch("progress"));
		const timersAfterProgress = timers.filter((timer) => timer.ms === WATCHDOG_MS);
		expect(timersAfterProgress).toHaveLength(1);
		expect(timersAfterProgress[0]).not.toBe(firstTimer);
		expect(actions.setPlayerError).not.toHaveBeenCalled();

		act(() => dispatch("timeupdate"));
		const resetTimer = timers.find((timer) => timer.ms === WATCHDOG_MS);
		if (!resetTimer) throw new Error("no buffering watchdog armed");

		act(() => resetTimer.fn());
		expect(actions.setPlayerError).toHaveBeenCalledWith(true);
	});

	test("playback resuming clears the watchdog so normal playback never errors", () => {
		const { actions, dispatch } = createNativeVideoHarness();

		act(() => dispatch("waiting"));
		expect(timers.some((timer) => timer.ms === WATCHDOG_MS)).toBe(true);

		act(() => dispatch("playing"));

		expect(timers.some((timer) => timer.ms === WATCHDOG_MS)).toBe(false);
		expect(actions.setPlayerError).not.toHaveBeenCalled();
	});
});
