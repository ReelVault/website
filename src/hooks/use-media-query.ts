import { useSyncExternalStore } from "react";

import { noopCleanup } from "@/lib/detach";

// Lazily created so a module-scope `window.matchMedia` breaks neither SSR nor
// non-browser imports. Cached per query string so subscribe/getSnapshot keep a
// stable identity and every hook with the same query shares one listener.
const mediaQueries = new Map<string, MediaQueryList>();
const subscribers = new Map<string, (onChange: () => void) => () => void>();
const snapshots = new Map<string, () => boolean>();

function getMediaQueryList(query: string): MediaQueryList | null {
	const cached = mediaQueries.get(query);
	if (cached) return cached;

	if (typeof window === "undefined") return null;

	const list = window.matchMedia(query);
	mediaQueries.set(query, list);

	return list;
}

function getSubscriber(query: string): (onChange: () => void) => () => void {
	const cached = subscribers.get(query);
	if (cached) return cached;

	const subscribe = (onChange: () => void) => {
		const list = getMediaQueryList(query);
		if (!list) return noopCleanup;

		list.addEventListener("change", onChange);

		return () => list.removeEventListener("change", onChange);
	};
	subscribers.set(query, subscribe);

	return subscribe;
}

function getSnapshot(query: string): () => boolean {
	const cached = snapshots.get(query);
	if (cached) return cached;

	const snapshot = () => getMediaQueryList(query)?.matches ?? false;
	snapshots.set(query, snapshot);

	return snapshot;
}

const serverSnapshot = () => false;

/**
 * Subscribes to a CSS media query. Used to decide whether an always-visible
 * desktop surface must mount eagerly, or whether a heavy interaction-only
 * component can stay unmounted (and out of the eager bundle) on small screens.
 */
export function useMediaQuery(query: string): boolean {
	return useSyncExternalStore(getSubscriber(query), getSnapshot(query), serverSnapshot);
}
