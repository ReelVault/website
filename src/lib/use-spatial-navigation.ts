import { useEffect } from "react";

import { detach, noopCleanup } from "@/lib/detach";
import { isTvDevice } from "@/utils/tv-device";

/**
 * Mounts the D-pad/arrow spatial navigation for the lifetime of the layout.
 * Player layouts deliberately don't call this — the player owns its own
 * arrow-key shortcuts (seek/volume).
 *
 * Arrow keys must keep scrolling on desktop; only TV remotes/D-pads opt in.
 *
 * The engine is TV-only, so it is split out of the eager graph: on a TV the
 * chunk fetch starts when this module is first evaluated (in parallel with
 * the boot graph, long before the layout effect runs); on desktop/mobile
 * nothing is fetched. Until it resolves no spatial listener is registered —
 * initSpatialNavigation() adds its keydown listener atomically on load, so
 * no half-initialized handler can run; the first keypress after registration
 * resolves initial focus via findInitialCandidate.
 */
const spatialNavigationPromise = isTvDevice() ? import("./spatial-navigation") : null;

export function useSpatialNavigation(): void {
	useEffect(() => {
		if (!spatialNavigationPromise) return noopCleanup;

		let cleanup: (() => void) | undefined;
		let cancelled = false;
		detach(async () => {
			const navigation = await spatialNavigationPromise;
			if (!cancelled) cleanup = navigation.initSpatialNavigation();
		});

		return () => {
			cancelled = true;
			cleanup?.();
		};
	}, []);
}
