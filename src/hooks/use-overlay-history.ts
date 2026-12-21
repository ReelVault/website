import { useEffect, useRef, useState } from "react";

import { noopCleanup } from "@/lib/detach";
import { safeUuid } from "@/utils/id-utils";

/** History state carrying the synthetic overlay marker pushed while open. */
interface OverlayHistoryState {
	overlayId?: string;
}

/** Change details handed to a wrapper's `onOpenChange` when Back closes its overlay. */
export interface OverlayHistoryCloseDetails {
	reason: "none";
	event: Event;
	cancel: () => void;
	allowPropagation: () => void;
	isCanceled: boolean;
	isPropagationAllowed: boolean;
	trigger: Element | undefined;
	preventUnmountOnClose: () => void;
}

/** Synthetic `onOpenChange` details for a close requested by the browser Back gesture, not by Base UI itself. */
export function overlayHistoryCloseDetails(): OverlayHistoryCloseDetails {
	return {
		reason: "none",
		event: new Event("popstate"),
		cancel: noopCleanup,
		allowPropagation: noopCleanup,
		isCanceled: false,
		isPropagationAllowed: false,
		trigger: undefined,
		preventUnmountOnClose: noopCleanup,
	};
}

function isOverlayHistoryState(value: unknown): value is OverlayHistoryState {
	return typeof value === "object" && value !== null && "overlayId" in value;
}

// Stack of currently mounted overlays. A back gesture pops the top entry, while
// a UI close of the top overlay also pops one entry — the latter must not make
// the overlay underneath think the user pressed Back.
const openOverlayIds: string[] = [];
// The overlay that must ignore the next pop: the one left on top after a UI
// close consumed the synthetic entry. Naming it keeps other listeners (closed
// overlays included) from consuming the suppression first.
let suppressPopFor: string | null = null;

function pushOverlay(id: string): void {
	openOverlayIds.push(id);
}

function removeOverlay(id: string): void {
	const index = openOverlayIds.indexOf(id);
	if (index !== -1) openOverlayIds.splice(index, 1);
}

function isTopOverlay(id: string): boolean {
	return openOverlayIds[openOverlayIds.length - 1] === id;
}

type OverlayHistoryAction = { type: "PUSH" | "REPLACE" | "FORWARD" | "BACK" } | { type: "GO"; index: number };

interface RouterHistoryLike {
	notify: (action: OverlayHistoryAction) => void;
}

const guardedHistories = new WeakSet<object>();
let pendingOverlayConsume = false;
let pendingConsumeReset: ReturnType<typeof setTimeout> | null = null;

/**
 * TanStack Router's patched history notifies its router on every popstate, including
 * the synthetic entry overlays push. A pop back to that entry must close the overlay
 * without making the router reload the page underneath. Called once by main.tsx.
 */
export function registerOverlayHistory(history: RouterHistoryLike): void {
	if (guardedHistories.has(history)) return;

	guardedHistories.add(history);
	const originalNotify = history.notify.bind(history);
	history.notify = (action) => {
		if (action.type === "GO" && (openOverlayIds.length > 0 || pendingOverlayConsume)) {
			clearPendingConsumeReset();
			pendingOverlayConsume = false;

			return;
		}

		originalNotify(action);
	};
}

function clearPendingConsumeReset(): void {
	if (pendingConsumeReset === null) return;

	clearTimeout(pendingConsumeReset);
	pendingConsumeReset = null;
}

function suppressNextRouterNotify(): void {
	pendingOverlayConsume = true;
	clearPendingConsumeReset();
	// Safety net if the popstate never reaches the router notify hook.
	pendingConsumeReset = setTimeout(() => {
		pendingConsumeReset = null;
		pendingOverlayConsume = false;
	}, 100);
}

/**
 * Closes an overlay (dialog/sheet) on browser/hardware Back instead of
 * navigating away. While the overlay is open a synthetic history entry is
 * pushed; popping it (Back gesture) closes the overlay. Closing via the UI
 * consumes the synthetic entry so the stack stays balanced.
 *
 * The shared Dialog/Sheet/AlertDialog wrappers register here, so every
 * overlay built on them gets the behavior without a per-overlay call.
 *
 * Tradeoff: if the user navigates programmatically while the overlay is open
 * (e.g. picks a search result), the synthetic entry stays behind — one extra
 * Back press on that page. Safe by design: never closes mid-navigation.
 */
export function useOverlayHistory(isOpen: boolean, onClose: () => void) {
	const [overlayId] = useState(() => safeUuid());
	const closedByPopRef = useRef(false);
	const onCloseRef = useRef(onClose);
	const pendingConsumeRef = useRef<symbol | null>(null);
	useEffect(() => {
		onCloseRef.current = onClose;
	});

	useEffect(() => {
		if (!isOpen) return noopCleanup;
		// A StrictMode remount runs setup -> cleanup -> setup in the same commit;
		// the second setup cancels the deferred consume before it pops history.
		pendingConsumeRef.current = null;
		closedByPopRef.current = false;
		pushOverlay(overlayId);
		const alreadyOwned = isOverlayHistoryState(window.history.state) && window.history.state.overlayId === overlayId;
		// TanStack Router patches window.history.pushState and treats any call as a
		// navigation; use the native method so an overlay entry stays invisible to it.
		if (!alreadyOwned) History.prototype.pushState.call(window.history, { ...window.history.state, overlayId }, "");

		const onPopState = () => {
			if (!isTopOverlay(overlayId)) return;

			// A UI close of the overlay above already consumed this pop.
			if (suppressPopFor === overlayId) {
				suppressPopFor = null;

				return;
			}

			closedByPopRef.current = true;
			removeOverlay(overlayId);
			onCloseRef.current();
		};

		window.addEventListener("popstate", onPopState);

		return () => {
			window.removeEventListener("popstate", onPopState);
			removeOverlay(overlayId);

			// Closing via the UI consumes the synthetic entry, but a pop that
			// returns to a lower overlay must not close that lower overlay. Defer
			// the consume so StrictMode's immediate remount can cancel it.
			if (!closedByPopRef.current && isOverlayHistoryState(window.history.state) && window.history.state.overlayId === overlayId) {
				const token = Symbol(overlayId);
				pendingConsumeRef.current = token;
				setTimeout(() => {
					if (pendingConsumeRef.current !== token) return;

					pendingConsumeRef.current = null;
					// Only a still-open lower overlay needs to ignore this programmatic pop.
					suppressPopFor = openOverlayIds.at(-1) ?? null;
					suppressNextRouterNotify();
					window.history.back();
				}, 0);
			}
		};
	}, [isOpen, overlayId]);
}
