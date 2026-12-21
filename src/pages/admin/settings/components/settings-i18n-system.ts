import { m } from "@/paraglide/messages";

import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** System setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const SYSTEM_TRANSLATIONS: Record<string, SettingTranslation> = {
	"catalog.newContentWindowDays": {
		label: () => m.admin_settings_catalog_new_content_days(),
		description: () => m.admin_settings_catalog_new_content_days_description(),
	},
	"profiles.maxProfilesPerUser": {
		label: () => m.admin_settings_max_profiles_per_user(),
		description: () => m.admin_settings_max_profiles_per_user_desc(),
	},
	"paths.transcodes": {
		label: () => m.admin_settings_label_transcodes_path(),
		description: () => m.admin_settings_workdir_description(),
	},
	"paths.downloads": {
		label: () => m.admin_settings_label_downloads_path(),
		description: () => m.admin_settings_downloads_dir_description(),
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
	"system.database.backupUploadMaxBytes": {
		label: () => m.admin_settings_backup_upload_max_bytes(),
		description: () => m.admin_settings_backup_upload_max_bytes_description(),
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
	"paths.cache": {
		label: () => m.admin_settings_label_paths_cache(),
		description: () => m.admin_settings_desc_paths_cache(),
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

registerSettingTranslations(SYSTEM_TRANSLATIONS);
