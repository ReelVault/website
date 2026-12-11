import { afterEach, describe, expect, mock, test } from "bun:test";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { TrickplayFrame } from "@/pages/player/hooks/use-player-trickplay";
import { useTrickplayPrefetch } from "@/pages/player/hooks/use-player-trickplay";
import { ensureDom } from "@/test-utils/register-dom";

/** Prefetch batches are bounded and the previous batch is aborted before the next one starts. */
ensureDom();

const frames: TrickplayFrame[] = ["/a.jpg", "/b.jpg", "/c.jpg", "/d.jpg"].map((url) => ({ found: true, url }));
let signals: AbortSignal[] = [];
const originalFetch = globalThis.fetch;
const fetchMock = mock((_url: string | URL | Request, init?: RequestInit) => {
	if (init?.signal) signals.push(init.signal);

	return Promise.resolve(new Response(null, { status: 200 }));
});

afterEach(() => {
	cleanup();
	globalThis.fetch = originalFetch;
	signals = [];
	fetchMock.mockClear();
});

describe("trickplay prefetch cancellation", () => {
	test("at most three sprites are requested per batch", () => {
		globalThis.fetch = fetchMock as unknown as typeof fetch;
		const { result } = renderHook(() => useTrickplayPrefetch(() => frames, true));

		act(() => result.current.prefetch(10));
		expect(fetchMock).toHaveBeenCalledTimes(3);
		expect(signals.every((signal) => !signal.aborted)).toBe(true);
	});

	test("moving the preview aborts the in-flight batch", () => {
		globalThis.fetch = fetchMock as unknown as typeof fetch;
		const { result } = renderHook(() => useTrickplayPrefetch(() => frames, true));

		act(() => result.current.prefetch(10));
		const firstBatch = [...signals];
		act(() => result.current.prefetch(20));

		expect(firstBatch.every((signal) => signal.aborted)).toBe(true);
		expect(fetchMock).toHaveBeenCalledTimes(6);
	});

	test("disabling the mode or unmounting cancels the last batch", () => {
		globalThis.fetch = fetchMock as unknown as typeof fetch;
		const { result, rerender, unmount } = renderHook(({ enabled }) => useTrickplayPrefetch(() => frames, enabled), {
			initialProps: { enabled: true },
		});

		act(() => result.current.prefetch(10));
		rerender({ enabled: false });
		expect(signals.every((signal) => signal.aborted)).toBe(true);

		act(() => result.current.prefetch(30));
		expect(fetchMock).toHaveBeenCalledTimes(3);

		act(() => result.current.prefetch(40));
		const lastBatch = [...signals];
		act(() => unmount());
		expect(lastBatch.every((signal) => signal.aborted)).toBe(true);
	});

	test("a disabled prefetch makes no requests", () => {
		globalThis.fetch = fetchMock as unknown as typeof fetch;
		const { result } = renderHook(() => useTrickplayPrefetch(() => frames, false));

		act(() => result.current.prefetch(10));
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
