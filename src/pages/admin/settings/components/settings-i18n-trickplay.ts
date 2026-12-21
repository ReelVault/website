import { m } from "@/paraglide/messages";

import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Trickplay setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const TRICKPLAY_TRANSLATIONS: Record<string, SettingTranslation> = {
	"trickplay.enabled": {
		label: () => m.admin_settings_trickplay_enabled(),
		description: () => m.admin_settings_trickplay_enabled_description(),
	},
	"trickplay.autoOnRefresh": {
		label: () => m.admin_settings_trickplay_auto_on_refresh(),
		description: () => m.admin_settings_trickplay_auto_on_refresh_description(),
	},
	"trickplay.intervalSeconds": {
		label: () => m.admin_settings_trickplay_interval_seconds(),
		description: () => m.admin_settings_trickplay_interval_seconds_description(),
	},
	"trickplay.tileWidth": {
		label: () => m.admin_settings_trickplay_tile_width(),
		description: () => m.admin_settings_trickplay_tile_width_description(),
	},
	"trickplay.columns": {
		label: () => m.admin_settings_trickplay_columns(),
		description: () => m.admin_settings_trickplay_columns_description(),
	},
	"trickplay.maxFramesPerFile": {
		label: () => m.admin_settings_trickplay_max_frames(),
		description: () => m.admin_settings_trickplay_max_frames_description(),
	},
	"trickplay.storageMode": {
		label: () => m.admin_settings_trickplay_storage_label(),
		description: () => m.admin_settings_trickplay_storage_description(),
		options: {
			global: () => m.admin_settings_trickplay_storage_global(),
			sidecar: () => m.admin_settings_trickplay_storage_sidecar(),
		},
	},
	"trickplay.pauseMemoryPercent": {
		label: () => m.admin_settings_trickplay_pause_memory(),
		description: () => m.admin_settings_trickplay_pause_memory_description(),
	},
	"trickplay.jobCooldownMs": {
		label: () => m.admin_settings_trickplay_cooldown(),
		description: () => m.admin_settings_trickplay_cooldown_description(),
	},
	"trickplay.frameTimeoutMs": {
		label: () => m.admin_settings_trickplay_frame_timeout(),
		description: () => m.admin_settings_trickplay_frame_timeout_description(),
	},
	"trickplay.tileTimeoutMs": {
		label: () => m.admin_settings_trickplay_tile_timeout(),
		description: () => m.admin_settings_trickplay_tile_timeout_description(),
	},
	"trickplay.gridConcurrencyMultiplier": {
		label: () => m.admin_settings_trickplay_grid_multiplier(),
		description: () => m.admin_settings_trickplay_grid_multiplier_description(),
	},
	"trickplay.frameConcurrencyMultiplier": {
		label: () => m.admin_settings_trickplay_frame_multiplier(),
		description: () => m.admin_settings_trickplay_frame_multiplier_description(),
	},
	"system.artifacts.coreMaxStorageGb": {
		label: () => m.admin_settings_artifacts_core_max_storage_gb(),
		description: () => m.admin_settings_artifacts_core_max_storage_gb_description(),
	},
};

registerSettingTranslations(TRICKPLAY_TRANSLATIONS);
