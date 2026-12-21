import { m } from "@/paraglide/messages";

import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Resources setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const RESOURCES_TRANSLATIONS: Record<string, SettingTranslation> = {
	"system.resources.cpuProfile": {
		label: () => m.admin_settings_label_cpu_profile(),
		description: () => m.admin_settings_cpu_split_description(),
		options: {
			conservative: () => m.admin_settings_conservative(),
			balanced: () => m.admin_settings_balanced(),
			performance: () => m.admin_settings_high_perf_performance(),
			custom: () => m.admin_settings_option_custom(),
		},
	},
	"system.resources.maxCpuCores": {
		label: () => m.admin_settings_label_max_cores(),
		description: () => m.admin_settings_cpu_cores_cap(),
	},
	"system.resources.reservedCoresForWeb": {
		label: () => m.admin_settings_label_reserved_cores(),
		description: () => m.admin_settings_cpu_reserve_description(),
	},
	"system.resources.ffmpegMaxThreads": {
		label: () => m.admin_settings_max_ffmpeg_threads(),
		description: () => m.admin_settings_transcoder_thread_limit(),
	},
	"system.resources.workerPoolMaxConcurrent": {
		label: () => m.admin_settings_total_job_cap(),
		description: () => m.admin_settings_global_operation_cap(),
	},
	"system.resources.monitoringEnabled": {
		label: () => m.admin_settings_monitoring_enabled(),
		description: () => m.admin_settings_monitoring_enabled_description(),
	},
	"system.resources.monitoringIntervalMs": {
		label: () => m.admin_settings_monitoring_interval_ms(),
		description: () => m.admin_settings_monitoring_interval_ms_description(),
	},
	"system.resources.memoryThresholdPercent": {
		label: () => m.admin_settings_memory_threshold_percent(),
		description: () => m.admin_settings_memory_threshold_percent_description(),
	},
	"system.resources.memoryCriticalPercent": {
		label: () => m.admin_settings_memory_critical_percent(),
		description: () => m.admin_settings_memory_critical_percent_description(),
	},
	"system.resources.diskThresholdPercent": {
		label: () => m.admin_settings_disk_threshold_percent(),
		description: () => m.admin_settings_disk_threshold_percent_description(),
	},
	"system.resources.enableDynamicThrottling": {
		label: () => m.admin_settings_dynamic_throttling(),
		description: () => m.admin_settings_dynamic_throttling_description(),
	},
	"system.resources.throttleLowPriorityAbovePercent": {
		label: () => m.admin_settings_throttle_above_percent(),
		description: () => m.admin_settings_throttle_above_percent_description(),
	},
	"system.resources.streamingGuaranteedCores": {
		label: () => m.admin_settings_streaming_guaranteed_cores(),
		description: () => m.admin_settings_streaming_guaranteed_cores_description(),
	},
	"system.rescue.enabled": {
		label: () => m.admin_settings_rescue_enabled(),
		description: () => m.admin_settings_rescue_enabled_description(),
	},
	"system.rescue.eventLoopLagMs": {
		label: () => m.admin_settings_rescue_event_loop_lag(),
		description: () => m.admin_settings_rescue_event_loop_lag_description(),
	},
	"system.rescue.sustainMs": {
		label: () => m.admin_settings_rescue_sustain(),
		description: () => m.admin_settings_rescue_sustain_description(),
	},
	"system.rescue.releaseMs": {
		label: () => m.admin_settings_rescue_release(),
		description: () => m.admin_settings_rescue_release_description(),
	},
};

registerSettingTranslations(RESOURCES_TRANSLATIONS);
