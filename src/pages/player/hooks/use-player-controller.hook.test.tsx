import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { SessionQueueResponse } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Seeking again cancels the in-flight request so a stale seek cannot win the server race. */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, renderHook } = await import("@testing-library/react");
const { m } = await import("@/paraglide/messages");
const toastUtils = await import("@/utils/toast-utils");
const toastError = mock((_message: string, _error?: unknown) => undefined);
await mock.module("@/utils/toast-utils", () => ({ ...toastUtils, toastError }));

interface SeekRequestOptions {
	signal?: AbortSignal;
}

interface SeekResponse {
	position: number;
	startTime: number;
	reusedBuffer: boolean;
}

const seekCalls: Array<{ sessionId: string; position: number; requestOptions: SeekRequestOptions | undefined }> = [];
const pendingSeeks: Array<{ resolve: (response: SeekResponse) => void; reject: (error: Error) => void }> = [];

const seek = mock((sessionId: string, position: number, requestOptions?: SeekRequestOptions) => {
	seekCalls.push({ sessionId, position, requestOptions });

	return new Promise<SeekResponse>((resolve, reject) => {
		const abortError = new Error("Aborted");
		abortError.name = "AbortError";
		requestOptions?.signal?.addEventListener("abort", () => reject(abortError), { once: true });
		pendingSeeks.push({ resolve, reject });
	});
});

await mock.module("@/client/client", () => ({
	reelvault: {
		playbackSessions: {
			seek,
			keepAlive: mock(() => Promise.resolve({})),
		},
		subtitles: {
			getContent: mock(() => Promise.resolve("")),
			lookup: mock(() => Promise.resolve({ results: [] })),
			downloadFromProvider: mock(() => Promise.resolve({})),
		},
	},
}));

await mock.module("@tanstack/react-router", () => ({
	useNavigate: () => mock(() => Promise.resolve()),
	useLocation: (options?: { select?: (location: { pathname: string; search: Record<string, unknown> }) => unknown }) => {
		const location = { pathname: "/player/file-1", search: {} };

		return options?.select ? options.select(location) : location;
	},
}));

await mock.module("@/client/hooks/use-collections", () => ({
	useCollectionDetails: () => ({ data: undefined }),
}));

await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useMetadataCollection: () => ({ data: undefined }),
}));

await mock.module("@/client/hooks/use-episode-navigation", () => ({
	useEpisodeNeighbors: () => ({ data: undefined, isPending: false }),
}));

await mock.module("@/client/hooks/use-seasons", () => ({
	useSeasons: () => ({ data: { data: [] }, isPending: false }),
}));

await mock.module("@/client/hooks/use-player-queries", () => ({
	usePlayerMetadata: () => ({ data: undefined, isPending: false }),
	usePlayerEpisode: () => ({ data: undefined, isPending: false }),
	usePlayerMarkers: () => ({ data: [], isPending: false }),
	usePlayerChapters: () => ({ data: [], isPending: false }),
	usePlayerSubtitles: () => ({ data: [], isPending: false }),
}));

await mock.module("@/client/hooks/use-me-playback", () => ({
	savePlaybackProgress: mock(() => Promise.resolve()),
	usePlaybackSuggestion: () => ({ data: undefined }),
}));

await mock.module("@/client/hooks/use-profile-preferences", () => ({
	writeProfilePreferencesPatch: mock(() => Promise.resolve()),
}));

await mock.module("@/client/hooks/use-subtitle-delay", () => ({
	useSubtitleDelay: () => ({ fileDelayMs: undefined }),
}));

await mock.module("@/client/hooks/use-realtime", () => ({
	realtimeConnection: {
		setProfileId: mock(() => undefined),
		subscribeToSession: mock(() => undefined),
		unsubscribeFromSession: mock(() => undefined),
	},
	useRealtimeEvent: () => undefined,
}));

await mock.module("@/hooks/use-interval", () => ({
	useInterval: () => undefined,
}));

const realPlayback = await import("@/client/hooks/use-player-playback");
await mock.module("@/client/hooks/use-player-playback", () => ({
	...realPlayback,
	usePlaybackDiagnostics: () => ({ data: undefined, isPending: false, isError: false }),
	useSubtitleContent: () => ({ data: undefined, isPending: false }),
	useSubtitleSearch: () => ({ data: undefined, isPending: false, isError: false, mutate: mock(() => undefined) }),
	useSubtitleDownload: () => ({ isPending: false, isError: false, mutate: mock(() => undefined) }),
	useTranscodeProgress: () => ({ data: undefined, refetch: mock(() => Promise.resolve()) }),
	useTranscodeFinishedNotice: () => undefined,
}));

const { usePlayerController } = await import("@/pages/player/hooks/use-player-controller.hook");
const { createPlayerTimeStore } = await import("@/pages/player/utils/player-time-store");

const mediaFile = {
	metadataId: "meta-1",
	duration: 120,
	episodeId: null,
	audioStreams: [],
	videoStreams: [],
};
const session = {
	subtitlesEnabled: false,
	subtitleId: null,
	audioStreamIndex: undefined,
	heartbeatIntervalMs: undefined,
	queue: undefined,
	mode: "direct",
} as unknown as SessionQueueResponse;

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

function renderController() {
	return renderHook(
		() =>
			usePlayerController({
				mediaFileId: "file-1",
				mediaFile,
				session,
				sessionId: "session-1",
				resumePositionSeconds: undefined,
				playbackConfigKey: "session-1:op-1",
				onSessionExpired: () => Promise.resolve(),
				settings: {},
				profileId: undefined,
				profilePreferences: undefined,
				timeStore: createPlayerTimeStore(120),
				videoRef: { current: null },
				volumeState: {
					volume: 1,
					isMuted: false,
					playbackRate: 1,
					setVolume: mock(() => undefined),
					setMuted: mock(() => undefined),
					setPlaybackRate: mock(() => undefined),
				},
			}),
		{ wrapper },
	);
}

afterEach(() => {
	seekCalls.length = 0;
	pendingSeeks.length = 0;
	seek.mockClear();
	toastError.mockClear();
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("player seek requests", () => {
	test("a newer seek aborts the in-flight request and only the newer answer applies", async () => {
		const { result } = renderController();

		let firstSeek: Promise<void> | undefined;
		let secondSeek: Promise<void> | undefined;
		act(() => {
			firstSeek = result.current.actions.seek(30);
			secondSeek = result.current.actions.seek(90);
		});

		expect(seekCalls.map((call) => call.position)).toEqual([30, 90]);
		const firstSignal = seekCalls[0]?.requestOptions?.signal;
		const secondSignal = seekCalls[1]?.requestOptions?.signal;
		expect(firstSignal).toBeInstanceOf(AbortSignal);
		expect(secondSignal).toBeInstanceOf(AbortSignal);
		expect(firstSignal?.aborted).toBe(true);
		expect(secondSignal?.aborted).toBe(false);

		await act(async () => {
			pendingSeeks[1]?.resolve({ position: 90, startTime: 90, reusedBuffer: false });
			await Promise.all([firstSeek, secondSeek]);
		});

		expect(result.current.playlistRevision).toBe(1);
		expect(result.current.status.isBuffering).toBe(true);
	});

	test("a failed seek reports an error to the user instead of only logging it", async () => {
		const { result } = renderController();

		let seekError: unknown;
		await act(async () => {
			const seekRequest = result.current.actions.seek(30);
			pendingSeeks[0]?.reject(new Error("seek failed"));
			try {
				await seekRequest;
			} catch (error) {
				seekError = error;
			}
		});

		expect(seekError).toBeInstanceOf(Error);
		expect(toastError).toHaveBeenCalledWith(m.player_seek_failed(), expect.any(Error));
		expect(result.current.status.isBuffering).toBe(false);
	});
});
