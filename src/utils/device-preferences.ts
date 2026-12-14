import { resetPlayerPreferences } from "../pages/player/utils/player-preferences.storage";
import { resetContinueWatchingSort } from "./continue-watching-sort";
import { resetDashboardRowPreferences } from "./dashboard-row-preferences";
import { resetDetailsViewPreferences } from "./details-view-preferences";
import { resetUiScale } from "./interface-scale";
import { resetLibraryOrder } from "./library-order-preferences";
import { resetLibraryViewPreferences } from "./library-view-preferences";
import { resetProfileAccent } from "./profile-accent";
import { resetPluginSearchSectionPreference } from "./search-plugin-section-preferences";
import { resetSpoilerFree } from "./spoiler-free-preferences";
import { resetWebDisplayPreferences } from "./web-display-preferences";

/**
 * Every "This device" choice of one profile: layout, library defaults and
 * display tweaks that stay in this browser's localStorage because the server
 * profile preferences expose no field for them, the Continue Watching sort
 * and the plugin-results section switch on search (both device-global, not
 * per profile) and the player's own local stores. One
 * reset returns them all to their defaults; server-backed profile settings
 * are never touched here. The player's audio delay is session state, not a
 * device choice, so it stays out.
 */
export function resetDevicePreferences(profileId: string): void {
	const steps: Array<() => void> = [
		() => resetDetailsViewPreferences(profileId),
		() => resetDashboardRowPreferences(profileId),
		() => resetLibraryViewPreferences(profileId),
		() => resetLibraryOrder(profileId),
		() => resetSpoilerFree(profileId),
		() => resetUiScale(profileId),
		() => resetProfileAccent(profileId),
		resetWebDisplayPreferences,
		resetPluginSearchSectionPreference,
		resetContinueWatchingSort,
		() => resetPlayerPreferences(profileId),
	];

	// One blocked store must not stop the remaining resets: every step is
	// best-effort on its own, and the chain guards the ones that are not.
	for (const step of steps) {
		try {
			step();
		} catch {
			// Browser storage is best-effort (private mode / disabled storage).
		}
	}
}
