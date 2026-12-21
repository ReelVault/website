import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import { act, cleanup, renderHook } from "@testing-library/react";
import type React from "react";

import { ensureDom } from "@/test-utils/register-dom";

/** A tap toggles the controls; releasing a long press (the 2× boost) must not. */
ensureDom();

const video = { paused: false, playbackRate: 1, duration: 600, currentTime: 0 };
const setPlaybackRate = mock((rate: number) => {
	video.playbackRate = rate;
});

await mock.module("@/pages/player/player-context", () => ({
	usePlayerActions: () => ({
		videoRef: { current: video },
		volumeStateRef: { current: { volume: 1, isMuted: false, playbackRate: 1 } },
		seek: () => Promise.resolve(),
		getAbsoluteTime: (time: number) => time,
		setVolume: () => undefined,
		setMuted: () => undefined,
		setPlaybackRate,
	}),
}));
const { usePlayerTouchGestures } = await import("@/pages/player/hooks/use-player-touch-gestures");

const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
let timers: Array<{ id: number; fn: () => void; ms: number }> = [];
let nextId = 1;
let clock = 1000;

beforeEach(() => {
	timers = [];
	nextId = 1;
	clock = 1000;
	video.playbackRate = 1;
	setPlaybackRate.mockClear();
	spyOn(performance, "now").mockImplementation(() => clock);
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
	mock.restore();
});

const surface = { getBoundingClientRect: () => ({ left: 0 }), clientWidth: 900, clientHeight: 500 };
const touch = (x: number) => ({ pointerType: "touch", clientX: x, clientY: 200, currentTarget: surface }) as unknown as React.PointerEvent;

describe("touch gestures on the player surface", () => {
	test("a quick tap in the middle toggles the controls once the double-tap window passes", () => {
		const onSingleTap = mock(() => undefined);
		const { result } = renderHook(() => usePlayerTouchGestures({ onSingleTap }));

		act(() => result.current.onPointerDown(touch(450)));
		clock += 80;
		act(() => result.current.onPointerUp(touch(450)));
		const tapTimer = timers.find((timer) => timer.ms === 300);
		if (!tapTimer) throw new Error("no single-tap timer armed");
		act(() => tapTimer.fn());

		expect(onSingleTap).toHaveBeenCalledTimes(1);
	});

	test("releasing a long press ends the boost and does not count as a tap", () => {
		const onSingleTap = mock(() => undefined);
		const { result } = renderHook(() => usePlayerTouchGestures({ onSingleTap }));

		act(() => result.current.onPointerDown(touch(450)));
		const boostTimer = timers.find((timer) => timer.ms === 500);
		if (!boostTimer) throw new Error("no long-press timer armed");
		clock += 600;
		act(() => boostTimer.fn());
		expect(video.playbackRate).toBe(2);

		act(() => result.current.onPointerUp(touch(450)));

		expect(video.playbackRate).toBe(1);
		expect(timers.some((timer) => timer.ms === 300)).toBe(false);
		expect(onSingleTap).not.toHaveBeenCalled();
	});
});
