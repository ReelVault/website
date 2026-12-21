import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import type { PlayerActionsValue } from "../player-context";
import type { PlayerTimeStore } from "../utils/player-time-store";

/**
 * A stop racing a cast start must win at every await: once the viewer stops
 * (phase leaves "starting"), the pending start must not load media onto the
 * receiver or toast a failure for an attempt that was abandoned.
 */

beforeAll(() => ensureDom());
registerDomSuite(() => mock.restore());

const loadMediaMock = mock((_request: unknown) => Promise.resolve(undefined));
const endCastSessionMock = mock(() => undefined);
let currentSession: { loadMedia: typeof loadMediaMock } | null = null;
let createCastUrlImpl: () => Promise<{ url: string }> = () => Promise.resolve({ url: "https://cast.example/stream.m3u8" });

// Stable identity, like the real snapshot: useSyncExternalStore loops on a fresh object per read.
const READY_SNAPSHOT = { status: "ready", castState: "CONNECTED", deviceName: "Living TV" };

await mock.module("@/pages/player/utils/cast-sender", () => ({
	ensureCastSender: () => Promise.resolve(),
	getCastSenderSnapshot: () => READY_SNAPSHOT,
	subscribeCastSender: () => () => undefined,
	getCurrentCastSession: () => currentSession,
	getRemoteCast: () => null,
	requestCastSession: () => Promise.resolve(undefined),
	endCastSession: endCastSessionMock,
	toLoadRequest: (spec: unknown) => spec,
}));

await mock.module("@/client/client", () => ({
	reelvault: { playbackSessions: { createCastUrl: () => createCastUrlImpl() } },
}));

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { usePlayerCastController } = await import("@/pages/player/hooks/use-player-cast");

type CastInput = Parameters<typeof usePlayerCastController>[0];

function makeActions(syncPlaybackProgress: () => Promise<void>): PlayerActionsValue {
	return {
		setUserPlayIntent: mock(() => undefined),
		syncPlaybackProgress,
		setIsPaused: mock(() => undefined),
		seek: mock(() => Promise.resolve()),
		getAbsoluteTime: () => 0,
		updatePlaybackTime: mock(() => undefined),
	} as unknown as PlayerActionsValue;
}

function makeInput(syncPlaybackProgress: () => Promise<void>): CastInput {
	const video = {
		currentTime: 12,
		pause: mock(() => undefined),
		addEventListener: mock(() => undefined),
		removeEventListener: mock(() => undefined),
	} as unknown as HTMLVideoElement;

	return {
		enabled: true,
		sessionId: "session-1",
		title: "Example",
		videoRef: { current: video },
		actions: makeActions(syncPlaybackProgress),
		timeStore: {
			getTime: () => 12,
			getSnapshot: () => ({ currentTime: 12 }),
			subscribe: () => () => undefined,
		} as unknown as PlayerTimeStore,
	};
}

async function flushStart(): Promise<void> {
	// One macrotask lets every queued microtask of the abandoned start run, so
	// a missing phase guard would have had its chance to call loadMedia.
	await act(async () => {
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 0);
		});
	});
}

afterEach(() => {
	cleanup();
	currentSession = null;
	loadMediaMock.mockClear();
	endCastSessionMock.mockClear();
});

describe("usePlayerCastController start/stop race", () => {
	test("a stop during the progress sync keeps the TV silent", async () => {
		currentSession = { loadMedia: loadMediaMock };
		const syncGate = Promise.withResolvers<void>();
		let createCastUrlCalls = 0;
		createCastUrlImpl = () => {
			createCastUrlCalls += 1;

			return Promise.resolve({ url: "https://cast.example/stream.m3u8" });
		};
		const { result } = renderHook(() => usePlayerCastController(makeInput(() => syncGate.promise)));

		act(() => result.current.requestCast());
		await waitFor(() => expect(result.current.phase).toBe("starting"));

		act(() => result.current.stopCasting());
		expect(result.current.phase).toBe("idle");

		syncGate.resolve();
		await flushStart();

		expect(createCastUrlCalls).toBe(0);
		expect(loadMediaMock).not.toHaveBeenCalled();
		expect(result.current.phase).toBe("idle");
	});

	test("a stop during the cast URL request keeps the TV silent", async () => {
		currentSession = { loadMedia: loadMediaMock };
		const urlGate = Promise.withResolvers<{ url: string }>();
		let createCastUrlCalls = 0;
		createCastUrlImpl = () => {
			createCastUrlCalls += 1;

			return urlGate.promise;
		};
		const { result } = renderHook(() => usePlayerCastController(makeInput(() => Promise.resolve())));

		act(() => result.current.requestCast());
		await waitFor(() => expect(createCastUrlCalls).toBe(1));
		await waitFor(() => expect(result.current.phase).toBe("starting"));

		act(() => result.current.stopCasting());
		expect(result.current.phase).toBe("idle");

		urlGate.resolve({ url: "https://cast.example/stream.m3u8" });
		await flushStart();

		expect(loadMediaMock).not.toHaveBeenCalled();
		expect(result.current.phase).toBe("idle");
	});

	test("an uninterrupted start still casts", async () => {
		currentSession = { loadMedia: loadMediaMock };
		createCastUrlImpl = () => Promise.resolve({ url: "https://cast.example/stream.m3u8" });
		const { result } = renderHook(() => usePlayerCastController(makeInput(() => Promise.resolve())));

		act(() => result.current.requestCast());

		await waitFor(() => expect(result.current.phase).toBe("casting"));
		expect(loadMediaMock).toHaveBeenCalledTimes(1);
	});
});
