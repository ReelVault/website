import type * as React from "react";
import { createContext, useContext, useSyncExternalStore } from "react";

export const PortalContainerContext = createContext<HTMLElement | null>(null);

// One document listener fanned out to every subscriber: each portal instance
// (several per poster card) used to register its own `fullscreenchange`
// listener, so a long grid retained thousands of them.
const fullscreenListeners = new Set<() => void>();
let fullscreenBound = false;

function handleFullscreenChange(): void {
	for (const listener of fullscreenListeners) listener();
}

function subscribeFullscreen(callback: () => void) {
	if (typeof document === "undefined") {
		return () => {
			// No-op: no document in non-browser runtimes, nothing to clean up.
		};
	}

	fullscreenListeners.add(callback);
	if (!fullscreenBound) {
		fullscreenBound = true;
		document.addEventListener("fullscreenchange", handleFullscreenChange);
	}

	return () => {
		fullscreenListeners.delete(callback);
		if (fullscreenListeners.size === 0 && fullscreenBound) {
			fullscreenBound = false;
			document.removeEventListener("fullscreenchange", handleFullscreenChange);
		}
	};
}

function getFullscreenSnapshot(): HTMLElement | null {
	const element = typeof document !== "undefined" ? document.fullscreenElement : null;

	return element instanceof HTMLElement ? element : null;
}

function getFullscreenServerSnapshot(): HTMLElement | null {
	return null;
}

/**
 * Returns the effective container for Base UI portals:
 * 1. An explicitly passed container (if defined).
 * 2. The container from PortalContainerContext (e.g. video player container).
 * 3. The current document.fullscreenElement (if active).
 * 4. undefined (Base UI defaults to document.body).
 */
export function usePortalContainer(
	explicitContainer?: HTMLElement | ShadowRoot | React.RefObject<HTMLElement | ShadowRoot | null> | null,
): HTMLElement | ShadowRoot | React.RefObject<HTMLElement | ShadowRoot | null> | null | undefined {
	const contextContainer = useContext(PortalContainerContext);
	const fullscreenEl = useSyncExternalStore(subscribeFullscreen, getFullscreenSnapshot, getFullscreenServerSnapshot);

	if (explicitContainer !== undefined) {
		return explicitContainer;
	}

	if (contextContainer) {
		return contextContainer;
	}

	return fullscreenEl ?? undefined;
}
