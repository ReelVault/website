import { m } from "@/paraglide/messages";

import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Images setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const IMAGES_TRANSLATIONS: Record<string, SettingTranslation> = {
	"images.defaultQuality": {
		label: () => m.admin_settings_default_webp_quality(),
		description: () => m.admin_settings_thumbnail_compression(),
	},
	"images.defaultWidth": {
		label: () => m.admin_settings_default_thumbnail_width(),
		description: () => m.admin_settings_optimized_image_width(),
	},
	"images.maxWidth": {
		label: () => m.admin_settings_max_image_width(),
		description: () => m.admin_settings_max_scale_width(),
	},
	"images.maxHeight": {
		label: () => m.admin_settings_max_image_height(),
		description: () => m.admin_settings_max_scale_height(),
	},
	"images.maxUploadBytes": {
		label: () => m.admin_settings_max_upload_bytes(),
		description: () => m.admin_settings_max_upload_bytes(),
	},
};

registerSettingTranslations(IMAGES_TRANSLATIONS);
