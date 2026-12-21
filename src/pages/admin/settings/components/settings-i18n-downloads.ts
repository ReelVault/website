import { m } from "@/paraglide/messages";

import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Downloads setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const DOWNLOADS_TRANSLATIONS: Record<string, SettingTranslation> = {
	"downloads.enabled": {
		label: () => m.admin_settings_enable_offline_downloads(),
		description: () => m.admin_settings_allow_offline_requests(),
	},
	"downloads.maxStorageBytesPerProfile": {
		label: () => m.admin_settings_download_memory_limit(),
		description: () => m.admin_settings_max_buffered_size(),
	},
	"downloads.retentionDays": {
		label: () => m.admin_settings_download_retention(),
		description: () => m.admin_settings_download_retention_days(),
	},
	"downloads.maxConcurrentPerProfile": {
		label: () => m.admin_settings_max_downloads_per_profile(),
		description: () => m.admin_settings_max_downloads_per_profile_description(),
	},
	"downloads.autoDeleteWatchedDays": {
		label: () => m.admin_settings_label_downloads_auto_delete_watched_days(),
		description: () => m.admin_settings_desc_downloads_auto_delete_watched_days(),
	},
};

registerSettingTranslations(DOWNLOADS_TRANSLATIONS);
