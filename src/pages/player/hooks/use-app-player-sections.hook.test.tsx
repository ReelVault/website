import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useControlsVisibility } from "@/pages/player/hooks/use-app-player-sections.hook";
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
