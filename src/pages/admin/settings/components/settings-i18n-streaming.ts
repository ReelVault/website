import { m } from "@/paraglide/messages";

import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Streaming setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const STREAMING_TRANSLATIONS: Record<string, SettingTranslation> = {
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
};

registerSettingTranslations(STREAMING_TRANSLATIONS);
