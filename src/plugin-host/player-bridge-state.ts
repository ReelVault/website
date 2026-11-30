import type { PluginUiPlayerContext } from "@reelvault/sdk/plugin";
import { useSyncExternalStore } from "react";

/**
 * Live playback state of the mounted player, exposed to plugin surfaces
 * through the bridge. Written by a tiny sync component inside the player (an
 * external store, so ticks do not re-render the whole plugin host).
 *
 * Callbacks live in the same object so the host always calls the latest ones,
 * but only data changes notify subscribers — a callback identity change is not
 * a playback state change.
 */
export interface PlayerBridgeCallbacks {
	play: () => void;
	pause: () => void;
	seek: (time: number) => void;
	setRate: (rate: number) => void;
	setVolume: (volume: number) => void;
}

export interface PlayerBridgeState extends PluginUiPlayerContext, Partial<PlayerBridgeCallbacks> {}

type PlayerStateListener = (state: PluginUiPlayerContext) => void;

const DATA_KEYS: ReadonlyArray<keyof PluginUiPlayerContext> = [
	"currentTime",
	"duration",
	"mediaFileId",
	"sessionId",
	"paused",
	"rate",
	"volume",
	"buffered",
];

let state: PlayerBridgeState = {};
let snapshot: PluginUiPlayerContext = {};
const listeners = new Set<PlayerStateListener>();

function toPlayerContext(value: PlayerBridgeState): PluginUiPlayerContext {
	return {
		currentTime: value.currentTime,
		duration: value.duration,
		mediaFileId: value.mediaFileId,
		sessionId: value.sessionId,
		paused: value.paused,
		rate: value.rate,
		volume: value.volume,
		buffered: value.buffered,
	};
}

function isSameState(left: PluginUiPlayerContext, right: PluginUiPlayerContext): boolean {
	return DATA_KEYS.every((key) => left[key] === right[key]);
}

/** Publishes the player's current snapshot; identical data never notifies twice. */
export function setPlayerBridgeState(next: PlayerBridgeState): void {
	const nextSnapshot = toPlayerContext(next);
	state = next;
	if (isSameState(snapshot, nextSnapshot)) return;

	snapshot = nextSnapshot;
	for (const listener of listeners) listener(snapshot);
}

/** Latest state including callbacks — used by the host to invoke player actions. */
export function getPlayerBridgeState(): PlayerBridgeState {
	return state;
}

/** Stable, callback-free snapshot for `useSyncExternalStore` and plugin listeners. */
export function getPlayerState(): PluginUiPlayerContext {
	return snapshot;
}

export function subscribePlayerState(listener: PlayerStateListener): () => void {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
}

/** Plugin slots follow live player values without routing them through the host. */
export function usePlayerBridgeState(): PluginUiPlayerContext {
	return useSyncExternalStore(subscribePlayerState, getPlayerState, getPlayerState);
}
