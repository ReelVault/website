import { useCallback, useEffect, useState } from "react";

import { useMediaQuery } from "@/hooks/use-media-query";
import { noopCleanup } from "@/lib/detach";

/** How long one hero slide stays on screen; also the fill duration of its marker. */
export const HERO_ROTATION_MS = 10_000;

/**
 * Owns the hero carousel clock. A manual jump restarts the full delay instead of
 * inheriting the previous slide's remaining time, and a hidden tab pauses the
 * clock so the next visible frame always starts a whole slide.
 */
export function useHeroRotator({
	length,
	delay = HERO_ROTATION_MS,
	itemsKey,
}: {
	length: number;
	delay?: number;
	/** Changes when the slide list changes, e.g. after a Discover refresh. */
	itemsKey?: string;
}) {
	const [current, setCurrent] = useState(0);
	const [revision, setRevision] = useState(0);
	const [lastItemsKey, setLastItemsKey] = useState(itemsKey);
	const [lastLength, setLastLength] = useState(length);
	const [pageVisible, setPageVisible] = useState(() => (typeof document === "undefined" ? true : !document.hidden));
	const [paused, setPaused] = useState(false);
	const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
	const canAutoRotate = !reducedMotion && length > 1;
	const autoRotate = canAutoRotate && !paused;

	// A refreshed slide list can be shorter or point at different titles. Reset
	// during render (the derived-state pattern) so no frame renders stale data.
	if (lastItemsKey !== itemsKey || lastLength !== length) {
		setLastItemsKey(itemsKey);
		setLastLength(length);
		setCurrent(0);
		setRevision((value) => value + 1);
	} else if (length > 0 && current >= length) {
		setCurrent(0);
		setRevision((value) => value + 1);
	}

	const goTo = useCallback(
		(index: number) => {
			if (length <= 0) return;
			setCurrent(((index % length) + length) % length);
			// Bumping the revision restarts both the timer and the active marker's
			// fill, including when the user clicks the slide that is already open.
			setRevision((value) => value + 1);
		},
		[length],
	);

	useEffect(() => {
		const onVisibilityChange = () => {
			if (document.hidden) {
				setPageVisible(false);

				return;
			}

			setPageVisible(true);
			setRevision((value) => value + 1);
		};

		document.addEventListener("visibilitychange", onVisibilityChange);

		return () => document.removeEventListener("visibilitychange", onVisibilityChange);
	}, []);

	useEffect(() => {
		if (!(autoRotate && pageVisible)) return noopCleanup;

		const nextIndex = length > 0 ? (current + 1) % length : 0;
		const timer = window.setTimeout(() => {
			setCurrent(nextIndex);
			// The next slide gets a fresh countdown and a fresh marker fill.
			setRevision((value) => Math.max(value, revision) + 1);
		}, delay);

		return () => window.clearTimeout(timer);
	}, [autoRotate, pageVisible, delay, length, current, revision]);

	return {
		current,
		goTo,
		revision,
		autoRotate,
		canAutoRotate,
		isPaused: paused,
		togglePause: () => setPaused((value) => !value),
		durationMs: delay,
	};
}
