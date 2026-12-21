import { m } from "@/paraglide/messages";

import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Workers setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const WORKERS_TRANSLATIONS: Record<string, SettingTranslation> = {
	"workers.scheduling.pollIntervalMs": {
		label: () => m.admin_settings_queue_check_ms(),
		description: () => m.admin_settings_scheduler_interval_ms(),
	},
	"workers.definitions.libraryScan.timeoutMs": {
		label: () => m.admin_settings_library_scan_timeout(),
		description: () => m.admin_settings_library_scan_timeout_desc(),
	},
	"workers.definitions.downloadsProcess.timeoutMs": {
		label: () => m.admin_settings_downloads_timeout(),
		description: () => m.admin_settings_downloads_timeout_desc(),
	},
	"workers.definitions.imageProcessing.concurrency": {
		label: () => m.admin_settings_concurrency_image_processing(),
		description: () => m.admin_settings_parallel_image_jobs(),
	},
	"workers.definitions.mediaFileAnalysis.concurrency": {
		label: () => m.admin_settings_concurrency_analysis_files_video(),
		description: () => m.admin_settings_parallel_meta_reads(),
	},
	"workers.definitions.mediaFileTechnicalRefresh.concurrency": {
		label: () => m.admin_settings_concurrency_tech_refresh(),
		description: () => m.admin_settings_parallel_tech_refresh(),
	},
	"workers.definitions.metadataRefresh.concurrency": {
		label: () => m.admin_settings_concurrency_metadata_refresh(),
		description: () => m.admin_settings_parallel_external_queries(),
	},
	"workers.scheduling.unregisteredGraceMs": {
		label: () => m.admin_settings_label_workers_unregistered_grace_ms(),
		description: () => m.admin_settings_desc_workers_unregistered_grace_ms(),
	},
	"workers.scheduling.watchdogIntervalMs": {
		label: () => m.admin_settings_label_workers_watchdog_interval_ms(),
		description: () => m.admin_settings_desc_workers_watchdog_interval_ms(),
	},
	"workers.scheduling.watchdogEscalateAfterStalls": {
		label: () => m.admin_settings_label_workers_watchdog_escalate_after_stalls(),
		description: () => m.admin_settings_desc_workers_watchdog_escalate_after_stalls(),
	},
	"workers.scheduling.forceReleaseGraceMs": {
		label: () => m.admin_settings_label_workers_force_release_grace_ms(),
		description: () => m.admin_settings_desc_workers_force_release_grace_ms(),
	},
	"workers.scheduling.idleBackoffCapMs": {
		label: () => m.admin_settings_label_workers_idle_backoff_cap_ms(),
		description: () => m.admin_settings_desc_workers_idle_backoff_cap_ms(),
	},
};

registerSettingTranslations(WORKERS_TRANSLATIONS);
