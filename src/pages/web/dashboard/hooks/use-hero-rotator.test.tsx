import { afterEach, expect, jest, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();

const { act, cleanup, renderHook } = await import("@testing-library/react");
const { useHeroRotator } = await import("@/pages/web/dashboard/hooks/use-hero-rotator");

registerDomSuite();

function rotator(length = 3, delay = 1000) {
	return renderHook(({ length: size, delay: wait }) => useHeroRotator({ length: size, delay: wait }), {
		initialProps: { length, delay },
	});
}

afterEach(() => {
	cleanup();
	jest.useRealTimers();
});

test("advances to the next slide after the rotation delay", () => {
	jest.useFakeTimers();
	const { result } = rotator();

	act(() => {
		jest.advanceTimersByTime(999);
	});
	expect(result.current.current).toBe(0);

	act(() => {
		jest.advanceTimersByTime(1);
	});
	expect(result.current.current).toBe(1);
});

test("a manual jump restarts the whole delay", () => {
	jest.useFakeTimers();
	const { result } = rotator();

	act(() => {
		jest.advanceTimersByTime(900);
		result.current.goTo(2);
	});
	expect(result.current.current).toBe(2);

	// The old countdown had 100 ms left; the manual jump must not inherit it.
	act(() => {
		jest.advanceTimersByTime(900);
	});
	expect(result.current.current).toBe(2);

	act(() => {
		jest.advanceTimersByTime(100);
	});
	expect(result.current.current).toBe(0);
});

test("clicking the already active slide also restarts the countdown", () => {
	jest.useFakeTimers();
	const { result } = rotator();

	act(() => {
		jest.advanceTimersByTime(900);
		result.current.goTo(0);
	});

	act(() => {
		jest.advanceTimersByTime(900);
	});
	expect(result.current.current).toBe(0);

	act(() => {
		jest.advanceTimersByTime(100);
	});
	expect(result.current.current).toBe(1);
});

test("a refreshed slide list starts again from the first slide", () => {
	jest.useFakeTimers();
	const { result, rerender } = rotator(3);

	act(() => {
		jest.advanceTimersByTime(1000);
	});
	expect(result.current.current).toBe(1);

	rerender({ length: 2, delay: 1000 });

	expect(result.current.current).toBe(0);
});

test("pausing stops rotation until the user resumes it", () => {
	jest.useFakeTimers();
	const { result } = rotator(3);

	act(() => {
		result.current.togglePause();
	});
	expect(result.current.isPaused).toBe(true);
	expect(result.current.autoRotate).toBe(false);

	act(() => {
		jest.advanceTimersByTime(5000);
	});
	expect(result.current.current).toBe(0);

	act(() => {
		result.current.togglePause();
	});
	expect(result.current.isPaused).toBe(false);
	expect(result.current.autoRotate).toBe(true);

	act(() => {
		jest.advanceTimersByTime(1000);
	});
	expect(result.current.current).toBe(1);
});
