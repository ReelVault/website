import { beforeEach, describe, expect, mock, test } from "bun:test";

import { getPlayerBridgeState, getPlayerState, setPlayerBridgeState, subscribePlayerState } from "@/plugin-host/player-bridge-state";

beforeEach(() => {
	setPlayerBridgeState({});
});

describe("player bridge store", () => {
	test("notifies subscribers on changes and stops after unsubscribe", () => {
		const listener = mock();
		const unsubscribe = subscribePlayerState(listener);

		expect(listener).not.toHaveBeenCalled();

		setPlayerBridgeState({ currentTime: 12, duration: 120, mediaFileId: "file-1", sessionId: "session-1" });

		expect(listener).toHaveBeenCalledTimes(1);
		expect(listener).toHaveBeenCalledWith({
			currentTime: 12,
			duration: 120,
			mediaFileId: "file-1",
			sessionId: "session-1",
			paused: undefined,
			rate: undefined,
			volume: undefined,
			buffered: undefined,
		});
		expect(getPlayerState().currentTime).toBe(12);

		unsubscribe();
		setPlayerBridgeState({ currentTime: 13 });
		expect(listener).toHaveBeenCalledTimes(1);
		expect(getPlayerState().currentTime).toBe(13);
	});

	test("does not notify twice for unchanged data", () => {
		const listener = mock();
		const unsubscribe = subscribePlayerState(listener);
		const data = { currentTime: 5, duration: 100, paused: false, rate: 1.5, volume: 0.8 };

		setPlayerBridgeState(data);
		setPlayerBridgeState({ ...data });
		setPlayerBridgeState({ ...data, buffered: undefined });

		expect(listener).toHaveBeenCalledTimes(1);
		unsubscribe();
	});

	test("exposes all player fields through the live snapshot", () => {
		const buffered = [{ startTime: 0, endTime: 20 }];
		setPlayerBridgeState({
			currentTime: 3,
			duration: 90,
			mediaFileId: "file-2",
			sessionId: "session-2",
			paused: true,
			rate: 2,
			volume: 1.2,
			buffered,
		});

		expect(getPlayerState()).toMatchObject({
			currentTime: 3,
			duration: 90,
			mediaFileId: "file-2",
			sessionId: "session-2",
			paused: true,
			rate: 2,
			volume: 1.2,
			buffered,
		});
	});

	test("callbacks stay live without counting as state changes", () => {
		const seek = mock();
		const listener = mock();
		const unsubscribe = subscribePlayerState(listener);

		setPlayerBridgeState({ currentTime: 1, seek });
		getPlayerBridgeState().seek?.(42);

		const nextCallbacks = { play: mock(), pause: mock(), setRate: mock(), setVolume: mock(), seek: mock() };
		setPlayerBridgeState({ currentTime: 1, ...nextCallbacks });

		expect(listener).toHaveBeenCalledTimes(1);
		getPlayerBridgeState().play?.();
		getPlayerBridgeState().pause?.();
		getPlayerBridgeState().setRate?.(1.25);
		getPlayerBridgeState().setVolume?.(0.5);
		getPlayerBridgeState().seek?.(43);

		expect(seek).toHaveBeenCalledTimes(1);
		expect(seek).toHaveBeenCalledWith(42);
		for (const callback of Object.values(nextCallbacks)) expect(callback).toHaveBeenCalledTimes(1);
		expect(nextCallbacks.seek).toHaveBeenCalledWith(43);
		unsubscribe();
	});
});
