import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { PlaybackArtifact } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";

import { reelvault } from "@/client/client";
import type { TrickplayFrame } from "@/pages/player/hooks/use-player-trickplay";
import { usePlayerTrickplay, useTrickplayPrefetch } from "@/pages/player/hooks/use-player-trickplay";
import { ensureDom } from "@/test-utils/register-dom";

/** Prefetch batches are bounded and the previous batch is aborted before the next one starts. */
ensureDom();

let getArtifactsCalls = 0;
let getArtifactCalls: string[] = [];
let artifactsImpl: () => Promise<PlaybackArtifact[]> = () => Promise.resolve([]);
let artifactContentImpl: (artifactId: string) => Promise<Response> = () => Promise.resolve(new Response(""));

const originalGetArtifacts = reelvault.media.listArtifacts.bind(reelvault.media);
const originalGetArtifact = reelvault.media.getArtifact.bind(reelvault.media);

reelvault.media.listArtifacts = () => {
	getArtifactsCalls += 1;

	return artifactsImpl();
};
reelvault.media.getArtifact = (_mediaFileId: string, artifactId: string) => {
	getArtifactCalls.push(artifactId);

	return artifactContentImpl(artifactId);
};

afterAll(() => {
	reelvault.media.listArtifacts = originalGetArtifacts;
	reelvault.media.getArtifact = originalGetArtifact;
});

function vttArtifact(id: string): PlaybackArtifact {
	return {
		id,
		mediaFileId: "file-1",
		pluginId: "",
		kind: "trickplay",
		url: `/v1/media-files/file-1/artifacts/${id}.vtt`,
		contentType: "text/vtt",
		createdAt: "2026-01-01T00:00:00.000Z",
	};
}

const OLD_VTT =
	"WEBVTT\n\n00:00:00.000 --> 00:00:10.000\n/v1/media-files/file-1/artifacts/sprite-old-1#xywh=0,0,160,90\n\n00:00:10.000 --> 00:00:20.000\n/v1/media-files/file-1/artifacts/sprite-old-2#xywh=0,0,160,90\n";
const NEW_VTT =
	"WEBVTT\n\n00:00:00.000 --> 00:00:10.000\n/v1/media-files/file-1/artifacts/sprite-new-1#xywh=0,0,160,90\n\n00:00:10.000 --> 00:00:20.000\n/v1/media-files/file-1/artifacts/sprite-new-2#xywh=0,0,160,90\n";

function makeWrapper() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
}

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

describe("trickplay sprite failure refresh", () => {
	test("a failed sprite hides its cue and refetches the artifacts and VTT once per failure window", async () => {
		getArtifactsCalls = 0;
		getArtifactCalls = [];
		const gate = Promise.withResolvers<PlaybackArtifact[]>();
		artifactsImpl = () => (getArtifactsCalls === 1 ? Promise.resolve([vttArtifact("vtt-old")]) : gate.promise);
		artifactContentImpl = (artifactId) => Promise.resolve(new Response(artifactId === "vtt-old" ? OLD_VTT : NEW_VTT));

		const { result } = renderHook(() => usePlayerTrickplay("file-1"), { wrapper: makeWrapper() });

		await waitFor(() => expect(result.current.hasTrickplay).toBe(true));
		const firstUrl = result.current.getThumbnailAt(5).url;
		const secondUrl = result.current.getThumbnailAt(15).url;
		expect(firstUrl).toContain("sprite-old-1");
		expect(secondUrl).toContain("sprite-old-2");

		act(() => result.current.markSpriteUnavailable(firstUrl ?? ""));
		act(() => result.current.markSpriteUnavailable(secondUrl ?? ""));

		// The failed cue stays hidden while the refresh is in flight, and the
		// second failure in the same window does not start another refresh.
		expect(result.current.getThumbnailAt(5)).toEqual({ found: false });
		expect(getArtifactsCalls).toBe(2);

		gate.resolve([vttArtifact("vtt-new")]);

		await waitFor(() => expect(result.current.getThumbnailAt(5).url).toContain("sprite-new-1"));
		expect(getArtifactCalls).toContain("vtt-new");
	});

	test("a failed sprite does not refresh while the player is disabled", () => {
		getArtifactsCalls = 0;
		getArtifactCalls = [];
		artifactsImpl = () => Promise.resolve([vttArtifact("vtt-old")]);
		artifactContentImpl = () => Promise.resolve(new Response(OLD_VTT));

		const { result } = renderHook(() => usePlayerTrickplay("file-1", { enabled: false }), { wrapper: makeWrapper() });

		act(() => result.current.markSpriteUnavailable("/v1/media-files/file-1/artifacts/sprite-old-1"));
		expect(result.current.getThumbnailAt(5)).toEqual({ found: false });
		expect(getArtifactsCalls).toBe(0);
		expect(getArtifactCalls).toEqual([]);
	});
});
