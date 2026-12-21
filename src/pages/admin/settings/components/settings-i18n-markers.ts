import { m } from "@/paraglide/messages";

import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Markers setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const MARKERS_TRANSLATIONS: Record<string, SettingTranslation> = {
	"markers.introKeywords": {
		label: () => m.admin_settings_markers_intro_keywords(),
		description: () => m.admin_settings_markers_intro_keywords_description(),
	},
	"markers.creditsKeywords": {
		label: () => m.admin_settings_markers_credits_keywords(),
		description: () => m.admin_settings_markers_credits_keywords_description(),
	},
	"markers.recapKeywords": {
		label: () => m.admin_settings_markers_recap_keywords(),
		description: () => m.admin_settings_markers_recap_keywords_description(),
	},
};

registerSettingTranslations(MARKERS_TRANSLATIONS);
