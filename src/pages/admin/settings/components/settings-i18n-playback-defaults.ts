import { m } from "@/paraglide/messages";
import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Playback defaults setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const PLAYBACK_DEFAULTS_TRANSLATIONS: Record<string, SettingTranslation> = {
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
};

registerSettingTranslations(PLAYBACK_DEFAULTS_TRANSLATIONS);
