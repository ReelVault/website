import { playerPreferenceStores, resetPlayerExtraPreferences } from "../pages/player/utils/player-preferences.storage";
import { continueWatchingSortPreference } from "./continue-watching-sort";
import { dashboardRowPreferencesStore } from "./dashboard-row-preferences";
import { detailsViewPreferencesStore } from "./details-view-preferences";
import { uiScalePreference } from "./interface-scale";
import { libraryOrderPreference } from "./library-order-preferences";
import { libraryViewPreferencesStore } from "./library-view-preferences";
import { profileAccentPreference } from "./profile-accent";
import { pluginSearchSectionPreference } from "./search-plugin-section-preferences";
import { spoilerFreePreference } from "./spoiler-free-preferences";
import { resetStoredPreferences } from "./storage-preferences";
import { backdropBlurPreference, imageWidthLimitPreference } from "./web-display-preferences";

/**
 * The registry of factory-created device preferences. Each store owns its
 * key, format and reset semantics; adding a preference means declaring its
 * store and listing it here — there is no second key list to keep in sync.
 */
const devicePreferenceStores = [
	detailsViewPreferencesStore,
	dashboardRowPreferencesStore,
	libraryViewPreferencesStore,
	libraryOrderPreference,
	spoilerFreePreference,
	uiScalePreference,
	profileAccentPreference,
	backdropBlurPreference,
	imageWidthLimitPreference,
	pluginSearchSectionPreference,
	continueWatchingSortPreference,
	...playerPreferenceStores,
];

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
	resetStoredPreferences(profileId, devicePreferenceStores);

	// The player's non-store keys (volume, mute, playback rate, bitrate cap
	// and the equalizer) have no factory store, so they reset separately.
	// One blocked store must not stop the remaining resets.
	try {
		resetPlayerExtraPreferences();
	} catch {
		// Browser storage is best-effort (private mode / disabled storage).
	}
}
