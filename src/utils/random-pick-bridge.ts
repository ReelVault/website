import type { RandomPickRequest } from "@/client/hooks/use-random-pick";

/**
 * Connects the command palette and the Discover button to one dialog host in
 * the root layout, the same way player commands reach the player palette.
 */
let request: RandomPickRequest | null = null;
const listeners = new Set<() => void>();

function notify(): void {
	for (const listener of listeners) listener();
}

export function getRandomPickRequest(): RandomPickRequest | null {
	return request;
}

export function subscribeRandomPickRequest(listener: () => void): () => void {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
}

/** Each request is a fresh object so reopening with the same filters remounts the dialog. */
export function openRandomPick(next?: RandomPickRequest): void {
	request = { ...(next ?? { unwatched: true }) };
	notify();
}

export function closeRandomPick(): void {
	request = null;
	notify();
}
