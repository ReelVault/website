import { DOWNLOADS_TRANSLATIONS } from "./settings-i18n-downloads";
import { IMAGES_TRANSLATIONS } from "./settings-i18n-images";
import { MARKERS_TRANSLATIONS } from "./settings-i18n-markers";
import { NETWORK_TRANSLATIONS } from "./settings-i18n-network";
import { NOTIFICATIONS_TRANSLATIONS } from "./settings-i18n-notifications";
import { PLAYBACK_DEFAULTS_TRANSLATIONS } from "./settings-i18n-playback-defaults";
import {
	getSettingDescription as getRegisteredDescription,
	getSettingLabel as getRegisteredLabel,
	registerSettingTranslations,
} from "./settings-i18n-registry";
import { RESOURCES_TRANSLATIONS } from "./settings-i18n-resources";
import { SCANNING_TRANSLATIONS } from "./settings-i18n-scanning";
import { STREAMING_TRANSLATIONS } from "./settings-i18n-streaming";
import { SYSTEM_TRANSLATIONS } from "./settings-i18n-system";
import { TRICKPLAY_TRANSLATIONS } from "./settings-i18n-trickplay";
import { WORKERS_TRANSLATIONS } from "./settings-i18n-workers";

/**
 * Aggregated catalog: importing this module registers every tab slice.
 * Production tab panels import only their own slice (settings-page-parts), so a
 * cold settings load fetches just the active tab's messages; this module keeps
 * the full catalog registered for tests/tools that look labels up by key.
 * Slices also self-register on import; re-registering the same entries here
 * replaces them with identical translations.
 */
const SETTINGS_TRANSLATIONS = {
	...DOWNLOADS_TRANSLATIONS,
	...IMAGES_TRANSLATIONS,
	...MARKERS_TRANSLATIONS,
	...NETWORK_TRANSLATIONS,
	...NOTIFICATIONS_TRANSLATIONS,
	...PLAYBACK_DEFAULTS_TRANSLATIONS,
	...RESOURCES_TRANSLATIONS,
	...SCANNING_TRANSLATIONS,
	...STREAMING_TRANSLATIONS,
	...SYSTEM_TRANSLATIONS,
	...TRICKPLAY_TRANSLATIONS,
	...WORKERS_TRANSLATIONS,
};

registerSettingTranslations(SETTINGS_TRANSLATIONS);

export function getSettingLabel(key: string): string {
	return getRegisteredLabel(key);
}

export function getSettingDescription(key: string): string {
	return getRegisteredDescription(key);
}
