import { m } from "@/paraglide/messages";

import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Scanning setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const SCANNING_TRANSLATIONS: Record<string, SettingTranslation> = {
	"scanning.autoWatcherEnabled": {
		label: () => m.admin_settings_realtime_monitoring(),
		description: () => m.admin_settings_autoscan_description(),
	},
	"scanning.autoWatcherDelaySeconds": {
		label: () => m.admin_settings_scan_delay_seconds(),
		description: () => m.admin_settings_quiet_period_description(),
	},
	"scanning.pathScanTimeoutMs": {
		label: () => m.admin_settings_path_scan_timeout(),
		description: () => m.admin_settings_path_scan_timeout_desc(),
	},
	"scanning.concurrency": {
		label: () => m.admin_settings_concurrency_scan_library(),
		description: () => m.admin_settings_parallel_scan_ops(),
	},
	"scanning.ffprobeConcurrency": {
		label: () => m.admin_settings_concurrency_analysis_ffprobe_0(),
		description: () => m.admin_settings_max_ffprobe_processes(),
	},
	"ffprobe.path": {
		label: () => m.admin_settings_ffprobe_path(),
		description: () => m.admin_settings_ffprobe_path_description(),
	},
	"scanning.autoWatcherCooldownSeconds": {
		label: () => m.admin_settings_scanning_watcher_cooldown(),
		description: () => m.admin_settings_scanning_watcher_cooldown_description(),
	},
	"scanning.supportedVideoExtensions": {
		label: () => m.admin_settings_scanning_video_extensions(),
		description: () => m.admin_settings_scanning_video_extensions_description(),
	},
	"scanning.ignorePatterns": {
		label: () => m.admin_settings_scanning_ignore_patterns(),
		description: () => m.admin_settings_scanning_ignore_patterns_description(),
	},
	"scanning.scheduledScanIntervalHours": {
		label: () => m.admin_settings_scanning_scheduled_scan(),
		description: () => m.admin_settings_scanning_scheduled_scan_description(),
	},
	"scanning.scanMode": {
		label: () => m.admin_settings_label_scanning_scan_mode(),
		description: () => m.admin_settings_desc_scanning_scan_mode(),
		options: {
			full: () => m.admin_settings_option_scan_full(),
			incremental: () => m.admin_settings_option_scan_incremental(),
		},
	},
	"scanning.watcherFallbackIntervalMinutes": {
		label: () => m.admin_settings_label_scanning_watcher_fallback_interval_minutes(),
		description: () => m.admin_settings_desc_scanning_watcher_fallback_interval_minutes(),
	},
};

registerSettingTranslations(SCANNING_TRANSLATIONS);
