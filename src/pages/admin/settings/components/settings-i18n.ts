import { m } from "@/paraglide/messages";

/** Lazy message thunks: evaluated on first accessor use, then frozen — importing this module runs no `m.*` calls. */
export interface SettingTranslation {
	label: string | (() => string);
	description: string | (() => string);
	options?: Record<string, string | (() => string)>;
}

export const SETTINGS_TRANSLATIONS: Record<string, SettingTranslation> = {
	// ==================== RESOURCES & CPU ====================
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

	"catalog.newContentWindowDays": {
		label: () => m.admin_settings_catalog_new_content_days(),
		description: () => m.admin_settings_catalog_new_content_days_description(),
	},

	// ==================== STREAMING & FFMPEG ====================
	"streaming.subtitleStorageMode": {
		label: () => m.admin_settings_subtitle_storage_mode(),
		description: () => m.admin_settings_subtitle_storage_mode_description(),
		options: {
			global: () => m.admin_settings_subtitle_storage_global(),
			sidecar: () => m.admin_settings_subtitle_storage_sidecar(),
		},
	},
	"ffmpeg.hwaccel": {
		label: () => m.admin_settings_hwaccel_ffmpeg(),
		description: () => m.admin_settings_hwaccel_engine(),
		options: {
			none: () => m.admin_settings_option_hwaccel_none(),
			auto: () => m.admin_settings_option_hwaccel_auto(),
			nvenc: "NVIDIA NVENC",
			vaapi: "VAAPI (Intel / AMD Linux)",
			qsv: "Intel Quick Sync Video (QSV)",
			amf: "AMD AMF",
			videotoolbox: "Apple VideoToolbox",
		},
	},
	"ffmpeg.hwaccelDevice": {
		label: () => m.admin_settings_gpu_device_path(),
		description: () => m.admin_settings_accel_device_path(),
	},
	"ffmpeg.gracefulShutdownTimeoutMs": {
		label: () => m.admin_settings_ffmpeg_close_timeout_ms(),
		description: () => m.admin_settings_transcode_finish_timeout(),
	},
	"stream.maxSessions": {
		label: () => m.admin_settings_max_total_sessions(),
		description: () => m.admin_settings_total_stream_cap(),
	},
	"stream.maxSessionsPerUser": {
		label: () => m.admin_settings_max_sessions_per_user(),
		description: () => m.admin_settings_per_user_stream_limit(),
	},
	"stream.maxPerStreamBandwidthKbps": {
		label: () => m.admin_settings_max_stream_bandwidth(),
		description: () => m.admin_settings_per_player_bandwidth_cap(),
	},
	"stream.hlsSegmentDurationSeconds": {
		label: () => m.admin_settings_hls_segment_seconds(),
		description: () => m.admin_settings_fmp4_segment_seconds(),
	},
	"stream.inactivityTimeoutMs": {
		label: () => m.admin_settings_session_idle_ms(),
		description: () => m.admin_settings_session_release_idle_ms(),
	},
	"stream.smartAudioTrackSelection": {
		label: () => m.admin_settings_smart_audio(),
		description: () => m.admin_settings_smart_audio_description(),
	},
	"stream.hlsMaxMuxingQueueSize": {
		label: () => m.admin_settings_hls_muxing_queue_size(),
		description: () => m.admin_settings_hls_muxing_queue_size_description(),
	},
	"stream.seekDebounceMs": {
		label: () => m.admin_settings_seek_debounce_ms(),
		description: () => m.admin_settings_seek_debounce_ms_description(),
	},
	"cast.enabled": {
		label: () => m.admin_settings_label_cast_enabled(),
		description: () => m.admin_settings_cast_enabled_description(),
	},

	// ==================== SCANNING & FILES ====================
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

	// ==================== IMAGES & MEDIA ====================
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

	// ==================== WORKERS & QUEUES ====================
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

	// ==================== DEFAULT PROFILE PREFERENCES ====================
	"profiles.maxProfilesPerUser": {
		label: () => m.admin_settings_max_profiles_per_user(),
		description: () => m.admin_settings_max_profiles_per_user_desc(),
	},
	"profiles.defaultPreferences.language": {
		label: () => m.admin_settings_default_app_language(),
		description: () => m.admin_settings_default_profile_language(),
	},
	"profiles.defaultPreferences.autoplay": {
		label: () => m.admin_settings_default_autoplay(),
		description: () => m.admin_settings_autoplay_next_description(),
	},
	"profiles.defaultPreferences.autoSkipIntro": {
		label: () => m.admin_settings_default_skip_intro(),
		description: () => m.admin_settings_auto_skip_intro(),
	},
	"profiles.defaultPreferences.autoSkipCredits": {
		label: () => m.admin_settings_default_skip_credits(),
		description: () => m.admin_settings_auto_next_at_credits(),
	},
	"profiles.defaultPreferences.autoSkipRecap": {
		label: () => m.admin_settings_default_skip_recap(),
		description: () => m.admin_settings_auto_skip_recap(),
	},
	"profiles.defaultPreferences.subtitlesEnabled": {
		label: () => m.admin_settings_default_subtitles(),
		description: () => m.admin_settings_default_subtitles_description(),
	},
	"profiles.defaultPreferences.forcedSubtitlesOnly": {
		label: () => m.admin_settings_label_forced_only(),
		description: () => m.admin_settings_forced_only_subtitles(),
	},
	"profiles.defaultPreferences.autoForcedSubtitles": {
		label: () => m.admin_settings_label_auto_forced(),
		description: () => m.admin_settings_forced_subtitles_description(),
	},
	"profiles.defaultPreferences.continueWatchingMinutes": {
		label: () => m.admin_settings_default_continue_watching(),
		description: () => m.admin_settings_default_continue_watching_desc(),
	},
	"profiles.defaultPreferences.theme": {
		label: () => m.common_theme_label(),
		description: () => m.admin_settings_default_theme_desc(),
		options: {
			system: () => m.common_theme_system(),
			light: () => m.common_theme_light(),
			dark: () => m.common_theme_dark(),
		},
	},
	"profiles.defaultPreferences.audioLanguage": {
		label: () => m.admin_users_audio_language(),
		description: () => m.admin_settings_default_audio_language_desc(),
	},
	"profiles.defaultPreferences.watchlistAutoRemoveWatched": {
		label: () => m.admin_settings_label_watchlist_auto_remove(),
		description: () => m.admin_settings_watchlist_auto_remove_desc(),
	},
	"profiles.defaultPreferences.resumeRewindSeconds": {
		label: () => m.settings_resume_rewind(),
		description: () => m.settings_resume_rewind_desc(),
	},
	"profiles.defaultPreferences.subtitleLanguage": {
		label: () => m.admin_users_subtitle_language(),
		description: () => m.admin_settings_default_subtitle_language_desc(),
	},
	"profiles.defaultPreferences.subtitleFallbackLanguages": {
		label: () => m.user_subtitle_fallback_languages(),
		description: () => m.admin_settings_default_subtitle_fallback_desc(),
	},
	"profiles.defaultPreferences.preferHearingImpaired": {
		label: () => m.settings_prefer_hearing_impaired(),
		description: () => m.admin_settings_prefer_hearing_impaired_desc(),
	},
	"profiles.defaultPreferences.subtitleSize": {
		label: () => m.admin_users_subtitle_size(),
		description: () => m.admin_settings_default_subtitle_size_desc(),
		options: {
			small: () => m.admin_users_size_small(),
			normal: () => m.admin_users_size_normal(),
			large: () => m.admin_users_size_large(),
			"extra-large": () => m.admin_users_size_very_large(),
		},
	},
	"profiles.defaultPreferences.subtitlePosition": {
		label: () => m.admin_users_subtitle_position(),
		description: () => m.admin_settings_default_subtitle_position_desc(),
		options: {
			bottom: () => m.admin_users_position_bottom(),
			top: () => m.admin_users_position_top(),
			middle: () => m.admin_users_position_middle(),
		},
	},
	"profiles.defaultPreferences.subtitleColor": {
		label: () => m.admin_users_subtitle_text_color(),
		description: () => m.admin_settings_default_subtitle_color_desc(),
		options: {
			white: () => m.admin_users_color_white(),
			yellow: () => m.admin_users_color_yellow(),
			cyan: () => m.admin_users_color_light_blue(),
			green: () => m.admin_users_color_green(),
		},
	},
	"profiles.defaultPreferences.subtitleBackground": {
		label: () => m.admin_users_subtitle_bg_style(),
		description: () => m.admin_settings_default_subtitle_background_desc(),
		options: {
			semi: () => m.admin_users_bg_semi_transparent(),
			none: () => m.admin_users_no_background(),
			solid: () => m.admin_users_bg_opaque_black(),
		},
	},

	// ==================== ADVANCED & SYSTEM ====================
	"paths.transcodes": {
		label: () => m.admin_settings_label_transcodes_path(),
		description: () => m.admin_settings_workdir_description(),
	},
	"paths.downloads": {
		label: () => m.admin_settings_label_downloads_path(),
		description: () => m.admin_settings_downloads_dir_description(),
	},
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
	"paths.backups": {
		label: () => m.admin_settings_label_backups_path(),
		description: () => m.admin_settings_backups_dir_description(),
	},
	"collections.minimalToShow": {
		label: () => m.admin_settings_min_collection_items(),
		description: () => m.admin_settings_min_collection_items_description(),
	},
	"plugins.providers.detailsCacheTtlMs": {
		label: () => m.admin_settings_query_cache_ms(),
		description: () => m.admin_settings_external_api_buffer(),
	},
	"plugins.blobs.retentionDays": {
		label: () => m.admin_settings_plugin_blob_retention_days(),
		description: () => m.admin_settings_plugin_blob_retention_days_description(),
	},
	"plugins.notifications.maxPerDayPerPlugin": {
		label: () => m.admin_settings_plugin_notifications_per_day(),
		description: () => m.admin_settings_plugin_notifications_per_day_description(),
	},
	"metadata.minMatchScore": {
		label: () => m.admin_settings_min_match_score(),
		description: () => m.admin_settings_min_match_score_description(),
	},
	"metadata.ratingAggregation": {
		label: () => m.admin_settings_label_rating_strategy(),
		description: () => m.admin_settings_rating_calc_description(),
		options: {
			votes: () => m.admin_settings_weighted_by_votes(),
			simple: () => m.admin_settings_simple_average(),
		},
	},
	"auth.allowRegistration": {
		label: () => m.admin_settings_allow_registration(),
		description: () => m.admin_settings_registration_description(),
	},
	"auth.pluginRoleClaims": {
		label: () => m.admin_settings_plugin_role_claims_label(),
		description: () => m.admin_settings_plugin_role_claims_description(),
	},
	"system.database.operationRetentionDays": {
		label: () => m.admin_settings_worker_history_days(),
		description: () => m.admin_settings_job_history_days(),
	},
	"api.pagination.defaultLimit": {
		label: () => m.admin_settings_default_page_size(),
		description: () => m.admin_settings_default_api_page_size(),
	},

	// ==================== NETWORK & ALLOWED ADDRESSES ====================
	"network.allowedOrigins": {
		label: () => m.admin_settings_allowed_urls_description(),
		description: () => m.admin_settings_allowed_urls_description(),
	},
	"network.allowedHosts": {
		label: () => m.admin_settings_allowed_hosts_label(),
		description: () => m.admin_settings_allowed_hosts_description(),
	},
	"network.trustLocalNetworks": {
		label: () => m.admin_settings_label_lan_trust(),
		description: () => m.admin_settings_private_networks_description(),
	},
	"discovery.enabled": {
		label: () => m.admin_settings_label_discovery_enabled(),
		description: () => m.admin_settings_discovery_enabled_description(),
	},
	"discovery.port": {
		label: () => m.admin_settings_label_discovery_port(),
		description: () => m.admin_settings_discovery_port_description(),
	},

	// ==================== MONITORING / RESCUE ====================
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

	// ==================== FFMPEG / FFPROBE BINARIES & QUALITY ====================
	"ffmpeg.path": {
		label: () => m.admin_settings_ffmpeg_path(),
		description: () => m.admin_settings_ffmpeg_path_description(),
	},
	"ffmpeg.preset": {
		label: () => m.admin_settings_ffmpeg_preset(),
		description: () => m.admin_settings_ffmpeg_preset_description(),
		options: {
			auto: () => m.admin_settings_option_preset_auto(),
			ultrafast: "ultrafast",
			superfast: "superfast",
			veryfast: "veryfast",
			faster: "faster",
			fast: "fast",
			medium: "medium",
			slow: "slow",
			slower: "slower",
			veryslow: "veryslow",
		},
	},
	"ffmpeg.crf": {
		label: () => m.admin_settings_ffmpeg_crf(),
		description: () => m.admin_settings_ffmpeg_crf_description(),
	},
	"ffmpeg.threads": {
		label: () => m.admin_settings_ffmpeg_threads(),
		description: () => m.admin_settings_ffmpeg_threads_description(),
	},
	"ffmpeg.toneMapping": {
		label: () => m.admin_settings_ffmpeg_tone_mapping(),
		description: () => m.admin_settings_ffmpeg_tone_mapping_description(),
		options: {
			auto: () => m.admin_settings_option_tone_auto(),
			none: () => m.admin_settings_option_tone_none(),
		},
	},
	"ffmpeg.toneMapAlgorithm": {
		label: () => m.admin_settings_ffmpeg_tone_map_algorithm(),
		description: () => m.admin_settings_ffmpeg_tone_map_algorithm_description(),
		options: {
			bt2390: () => m.admin_settings_option_tone_alg_bt2390(),
			hable: () => m.admin_settings_option_tone_alg_hable(),
			mobius: () => m.admin_settings_option_tone_alg_mobius(),
			reinhard: () => m.admin_settings_option_tone_alg_reinhard(),
		},
	},
	"ffmpeg.audioBitrateKbps": {
		label: () => m.admin_settings_ffmpeg_audio_bitrate(),
		description: () => m.admin_settings_ffmpeg_audio_bitrate_description(),
	},
	"ffmpeg.downmixToStereo": {
		label: () => m.admin_settings_ffmpeg_downmix_stereo(),
		description: () => m.admin_settings_ffmpeg_downmix_stereo_description(),
	},
	"ffprobe.path": {
		label: () => m.admin_settings_ffprobe_path(),
		description: () => m.admin_settings_ffprobe_path_description(),
	},

	// ==================== TRICKPLAY ====================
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

	// ==================== CORE ARTIFACTS ====================
	"system.artifacts.coreMaxStorageGb": {
		label: () => m.admin_settings_artifacts_core_max_storage_gb(),
		description: () => m.admin_settings_artifacts_core_max_storage_gb_description(),
	},

	// ==================== MARKERS ====================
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

	// ==================== SCANNING / PLUGINS / SYSTEM ====================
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
	"plugins.http.allowedDomains": {
		label: () => m.admin_settings_plugins_allowed_domains(),
		description: () => m.admin_settings_plugins_allowed_domains_description(),
	},
	"system.logs.retentionDays": {
		label: () => m.admin_settings_logs_retention_days(),
		description: () => m.admin_settings_logs_retention_days_description(),
	},
	"auth.enforceTwoFactor": {
		label: () => m.admin_settings_enforce_two_factor(),
		description: () => m.admin_settings_enforce_two_factor_description(),
	},
	"auth.sessionLifetimeDays": {
		label: () => m.admin_settings_session_lifetime_days(),
		description: () => m.admin_settings_session_lifetime_days_description(),
	},
	"auth.rateLimit.loginAccountMaxAttempts": {
		label: () => m.admin_settings_login_max_attempts(),
		description: () => m.admin_settings_login_max_attempts_description(),
	},
	"network.rateLimit.globalMax": {
		label: () => m.admin_settings_rate_limit_global_max(),
		description: () => m.admin_settings_rate_limit_global_max_description(),
	},
	"network.rateLimit.routeOverrides": {
		label: () => m.admin_settings_rate_limit_route_overrides(),
		description: () => m.admin_settings_rate_limit_route_overrides_description(),
	},
	"network.rateLimit.routeMultiplier": {
		label: () => m.admin_settings_rate_limit_route_multiplier(),
		description: () => m.admin_settings_rate_limit_route_multiplier_description(),
	},
	"system.database.notificationRetentionDays": {
		label: () => m.admin_settings_notification_retention(),
		description: () => m.admin_settings_notification_retention_description(),
	},
	"system.database.updateHistoryRetentionDays": {
		label: () => m.admin_settings_update_history_retention(),
		description: () => m.admin_settings_update_history_retention_description(),
	},
	"system.database.watchedHistoryRetentionDays": {
		label: () => m.admin_settings_watched_history_retention(),
		description: () => m.admin_settings_watched_history_retention_description(),
	},
	"system.database.backupUploadEnabled": {
		label: () => m.admin_settings_backup_upload_enabled(),
		description: () => m.admin_settings_backup_upload_enabled_description(),
	},
	"system.database.backupRetentionCount": {
		label: () => m.admin_settings_backup_retention_count(),
		description: () => m.admin_settings_backup_retention_count_description(),
	},
	"system.analytics.windowDays": {
		label: () => m.admin_settings_analytics_window_days(),
		description: () => m.admin_settings_analytics_window_days_description(),
	},
	"system.analytics.minPlaySeconds": {
		label: () => m.admin_settings_analytics_min_play_seconds(),
		description: () => m.admin_settings_analytics_min_play_seconds_description(),
	},
	"discover.recommendationRefreshHours": {
		label: () => m.admin_settings_label_discover_recommendation_refresh_hours(),
		description: () => m.admin_settings_desc_discover_recommendation_refresh_hours(),
	},
	"downloads.autoDeleteWatchedDays": {
		label: () => m.admin_settings_label_downloads_auto_delete_watched_days(),
		description: () => m.admin_settings_desc_downloads_auto_delete_watched_days(),
	},
	"paths.cache": {
		label: () => m.admin_settings_label_paths_cache(),
		description: () => m.admin_settings_desc_paths_cache(),
	},
	"playback.liveSwitchEnabled": {
		label: () => m.admin_settings_label_playback_live_switch_enabled(),
		description: () => m.admin_settings_desc_playback_live_switch_enabled(),
	},
	"playback.completionThreshold": {
		label: () => m.admin_settings_label_playback_completion_threshold(),
		description: () => m.admin_settings_desc_playback_completion_threshold(),
	},
	"playback.progressPersistWindowMs": {
		label: () => m.admin_settings_label_playback_progress_persist_window_ms(),
		description: () => m.admin_settings_desc_playback_progress_persist_window_ms(),
	},
	"playback.positionDiscontinuitySeconds": {
		label: () => m.admin_settings_label_playback_position_discontinuity_seconds(),
		description: () => m.admin_settings_desc_playback_position_discontinuity_seconds(),
	},
	"playback.backwardPositionToleranceSeconds": {
		label: () => m.admin_settings_label_playback_backward_position_tolerance_seconds(),
		description: () => m.admin_settings_desc_playback_backward_position_tolerance_seconds(),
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
	"audio.loudnorm": {
		label: () => m.admin_settings_label_audio_loudnorm(),
		description: () => m.admin_settings_desc_audio_loudnorm(),
		options: {
			off: () => m.admin_settings_option_loudnorm_off(),
			auto: () => m.admin_settings_option_loudnorm_auto(),
			on: () => m.admin_settings_option_loudnorm_on(),
		},
	},
	"audio.centerWeightedDownmix": {
		label: () => m.admin_settings_label_audio_center_weighted_downmix(),
		description: () => m.admin_settings_desc_audio_center_weighted_downmix(),
	},
	"stream.maxSoftwareTranscodes": {
		label: () => m.admin_settings_label_stream_max_software_transcodes(),
		description: () => m.admin_settings_desc_stream_max_software_transcodes(),
	},
	"stream.lanQualityProfileKbps": {
		label: () => m.admin_settings_label_stream_lan_quality_profile_kbps(),
		description: () => m.admin_settings_desc_stream_lan_quality_profile_kbps(),
	},
	"stream.wanQualityProfileKbps": {
		label: () => m.admin_settings_label_stream_wan_quality_profile_kbps(),
		description: () => m.admin_settings_desc_stream_wan_quality_profile_kbps(),
	},
	"stream.playlistTimeoutMs": {
		label: () => m.admin_settings_label_stream_playlist_timeout_ms(),
		description: () => m.admin_settings_desc_stream_playlist_timeout_ms(),
	},
	"stream.initialSegmentTimeoutMs": {
		label: () => m.admin_settings_label_stream_initial_segment_timeout_ms(),
		description: () => m.admin_settings_desc_stream_initial_segment_timeout_ms(),
	},
	"stream.seekSegmentTimeoutMs": {
		label: () => m.admin_settings_label_stream_seek_segment_timeout_ms(),
		description: () => m.admin_settings_desc_stream_seek_segment_timeout_ms(),
	},
	"stream.recoverySegmentTimeoutMs": {
		label: () => m.admin_settings_label_stream_recovery_segment_timeout_ms(),
		description: () => m.admin_settings_desc_stream_recovery_segment_timeout_ms(),
	},
	"stream.heartbeatIntervalMs": {
		label: () => m.admin_settings_label_stream_heartbeat_interval_ms(),
		description: () => m.admin_settings_desc_stream_heartbeat_interval_ms(),
	},
	"stream.cleanupIntervalMs": {
		label: () => m.admin_settings_label_stream_cleanup_interval_ms(),
		description: () => m.admin_settings_desc_stream_cleanup_interval_ms(),
	},
	"stream.sessionLimitRetryAfterSeconds": {
		label: () => m.admin_settings_label_stream_session_limit_retry_after_seconds(),
		description: () => m.admin_settings_desc_stream_session_limit_retry_after_seconds(),
	},
	"stream.switchReleaseGraceMs": {
		label: () => m.admin_settings_label_stream_switch_release_grace_ms(),
		description: () => m.admin_settings_desc_stream_switch_release_grace_ms(),
	},
	"stream.completedRequestTtlMs": {
		label: () => m.admin_settings_label_stream_completed_request_ttl_ms(),
		description: () => m.admin_settings_desc_stream_completed_request_ttl_ms(),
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
	"notifications.disabledCategories": {
		label: () => m.admin_settings_label_notifications_disabled_categories(),
		description: () => m.admin_settings_desc_notifications_disabled_categories(),
	},
	"notifications.digestWindowMinutes": {
		label: () => m.admin_settings_label_notifications_digest_window_minutes(),
		description: () => m.admin_settings_desc_notifications_digest_window_minutes(),
	},
	"notifications.channelLimitPerHour": {
		label: () => m.admin_settings_label_notifications_channel_limit_per_hour(),
		description: () => m.admin_settings_desc_notifications_channel_limit_per_hour(),
	},
	"notifications.coalesceQuietWindowMs": {
		label: () => m.admin_settings_label_notifications_coalesce_quiet_window_ms(),
		description: () => m.admin_settings_desc_notifications_coalesce_quiet_window_ms(),
	},
	"notifications.adminFailureDedupMs": {
		label: () => m.admin_settings_label_notifications_admin_failure_dedup_ms(),
		description: () => m.admin_settings_desc_notifications_admin_failure_dedup_ms(),
	},
	"notifications.channelDeliveryTimeoutMs": {
		label: () => m.admin_settings_label_notifications_channel_delivery_timeout_ms(),
		description: () => m.admin_settings_desc_notifications_channel_delivery_timeout_ms(),
	},
	"notifications.webhookUrl": {
		label: () => m.admin_settings_label_notifications_webhook_url(),
		description: () => m.admin_settings_desc_notifications_webhook_url(),
	},
	"notifications.webhookTypes": {
		label: () => m.admin_settings_label_notifications_webhook_types(),
		description: () => m.admin_settings_desc_notifications_webhook_types(),
	},
	"notifications.webhookSecretEncrypted": {
		label: () => m.admin_settings_label_notifications_webhook_secret_encrypted(),
		description: () => m.admin_settings_desc_notifications_webhook_secret_encrypted(),
	},
	"notifications.pushEnabled": {
		label: () => m.admin_settings_label_push_enabled(),
		description: () => m.admin_settings_push_enabled_description(),
	},
	"auth.registrationMode": {
		label: () => m.admin_settings_label_auth_registration_mode(),
		description: () => m.admin_settings_desc_auth_registration_mode(),
		options: {
			off: () => m.admin_settings_option_registration_off(),
			open: () => m.admin_settings_option_registration_open(),
			invite: () => m.admin_settings_option_registration_invite(),
			domain_allowlist: () => m.admin_settings_option_registration_domain_allowlist(),
		},
	},
	"auth.registrationAllowedDomains": {
		label: () => m.admin_settings_label_auth_registration_allowed_domains(),
		description: () => m.admin_settings_desc_auth_registration_allowed_domains(),
	},
	"auth.registrationInviteTtlHours": {
		label: () => m.admin_settings_label_auth_registration_invite_ttl_hours(),
		description: () => m.admin_settings_desc_auth_registration_invite_ttl_hours(),
	},
	"system.logs.level": {
		label: () => m.admin_settings_label_system_logs_level(),
		description: () => m.admin_settings_desc_system_logs_level(),
		options: {
			trace: () => m.admin_settings_option_log_trace(),
			debug: () => m.admin_settings_option_log_debug(),
			info: () => m.admin_settings_option_log_info(),
			warn: () => m.admin_settings_option_log_warn(),
			error: () => m.admin_settings_option_log_error(),
			fatal: () => m.admin_settings_option_log_fatal(),
		},
	},
	"auth.twoFactorMode": {
		label: () => m.admin_settings_label_auth_two_factor_mode(),
		description: () => m.admin_settings_desc_auth_two_factor_mode(),
		options: {
			off: () => m.admin_settings_option_two_factor_off(),
			admins: () => m.admin_settings_option_two_factor_admins(),
			all: () => m.admin_settings_option_two_factor_all(),
		},
	},
	"auth.twoFactorEnrollmentGraceDays": {
		label: () => m.admin_settings_label_auth_two_factor_enrollment_grace_days(),
		description: () => m.admin_settings_desc_auth_two_factor_enrollment_grace_days(),
	},
	"profiles.policies.seedDefaults": {
		label: () => m.admin_settings_label_profiles_policies_seed_defaults(),
		description: () => m.admin_settings_desc_profiles_policies_seed_defaults(),
	},
	"system.database.playbackEventsRetentionDays": {
		label: () => m.admin_settings_label_system_database_playback_events_retention_days(),
		description: () => m.admin_settings_desc_system_database_playback_events_retention_days(),
	},
	"system.database.auditRetentionDays": {
		label: () => m.admin_settings_label_system_database_audit_retention_days(),
		description: () => m.admin_settings_desc_system_database_audit_retention_days(),
	},
	"system.database.backupTargets": {
		label: () => m.admin_settings_label_system_database_backup_targets(),
		description: () => m.admin_settings_desc_system_database_backup_targets(),
	},
	"system.announcement": {
		label: () => m.admin_settings_label_system_announcement(),
		description: () => m.admin_settings_desc_system_announcement(),
	},
};

const CAMEL_CASE_BOUNDARY = /([a-z0-9])([A-Z])/g;
const SEPARATORS = /[_-]+/g;
const FIRST_CHARACTER = /^./;

/** Last-resort label for a new server setting: `completionThreshold` → "Completion threshold". */
function humanizeKey(key: string): string {
	const leaf = key.split(".").at(-1) ?? key;

	return leaf
		.replace(CAMEL_CASE_BOUNDARY, "$1 $2")
		.replace(SEPARATORS, " ")
		.trim()
		.replace(FIRST_CHARACTER, (character) => character.toUpperCase());
}

const resolvedMessages = new WeakMap<() => string, string>();

function resolveMessage(value: string | (() => string)): string {
	if (typeof value === "string") return value;

	const cached = resolvedMessages.get(value);
	if (cached !== undefined) return cached;

	const resolved = value();
	resolvedMessages.set(value, resolved);

	return resolved;
}

export function getSettingLabel(key: string): string {
	const label = SETTINGS_TRANSLATIONS[key]?.label;

	return label === undefined ? humanizeKey(key) : resolveMessage(label);
}

export function getSettingDescription(key: string): string {
	const description = SETTINGS_TRANSLATIONS[key]?.description;

	return description === undefined ? "" : resolveMessage(description);
}

export function getSettingOptionLabel(key: string, optionValue: string): string {
	const option = SETTINGS_TRANSLATIONS[key]?.options?.[optionValue];

	return option === undefined ? humanizeKey(optionValue) : resolveMessage(option);
}
