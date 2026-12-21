import { m } from "@/paraglide/messages";

import { coreMessages } from "./translate-core";
import { type CatalogMessage, hasParams, liveActivityMessages, type MessageParams } from "./translate-live-activity";

export type { MessageParams } from "./translate-live-activity";

/**
 * A refused route budget lists the malformed entries and the entries of routes that cannot be tuned. The server
 * sends both lists; an empty one names nothing, so only the list that has entries is shown.
 */
function routeOverrideMessage(inputs: MessageParams | undefined): string | null {
	if (!hasParams(inputs, ["malformed", "untunable"])) return null;

	const malformed = String(inputs.malformed);
	const untunable = String(inputs.untunable);
	if (untunable === "") return m.network_rate_limit_override_malformed({ malformed });

	if (malformed === "") return m.network_rate_limit_override_untunable({ untunable });

	return m.network_rate_limit_override_invalid({ malformed, untunable });
}

/**
 * Explicit index over catalog messages reachable as runtime string codes:
 * `DomainError.code` values and category fallbacks from the server, plus the
 * media-file audit reasons. Anything else falls back to the raw code — same
 * contract as before. Named `m.*` references (not `Object.entries(m)`) keep
 * the bundler tree-shaking the rest of the paraglide catalog out of the eager
 * client chunk.
 */
const dynamicMessages = {
	...liveActivityMessages,
	...coreMessages,
	// Announcement validation codes returned by POST/PUT /admin/announcement.
	announcement_invalid_link: () => m.announcement_invalid_link(),
	announcement_invalid_level: () => m.announcement_invalid_level(),
	// Admin domain codes returned by audit, user, log, backup, metadata and plugin management.
	admin_audit_export_too_large: () => m.admin_audit_export_too_large(),
	admin_backup_not_found: () => m.admin_backup_not_found(),
	admin_diagnostics_build_failed: () => m.admin_diagnostics_build_failed(),
	admin_invalid_backup_name: () => m.admin_invalid_backup_name(),
	admin_last_admin_protected: () => m.admin_last_admin_protected(),
	admin_log_path_invalid: () => m.admin_log_path_invalid(),
	admin_metadata_orphan_purge_in_progress: () => m.admin_metadata_orphan_purge_in_progress(),
	admin_metadata_refresh_batch_too_large: () => m.admin_metadata_refresh_batch_too_large(),
	admin_metadata_refresh_empty: () => m.admin_metadata_refresh_empty(),
	admin_metadata_refresh_in_progress: () => m.admin_metadata_refresh_in_progress(),
	admin_metadata_refresh_not_created: () => m.admin_metadata_refresh_not_created(),
	admin_plugin_uninstall_confirmation_required: () => m.admin_plugin_uninstall_confirmation_required(),
	admin_plugin_update_empty: () => m.admin_plugin_update_empty(),
	admin_self_delete_forbidden: () => m.admin_self_delete_forbidden(),
	admin_self_demotion_forbidden: () => m.admin_self_demotion_forbidden(),
	admin_session_idle_invalid: () => m.admin_session_idle_invalid(),
	admin_session_lifetime_invalid: () => m.admin_session_lifetime_invalid(),
	admin_session_revoke_failed: () => m.admin_session_revoke_failed(),
	admin_session_revoke_no_targets: () => m.admin_session_revoke_no_targets(),
	admin_session_revoke_self_excluded: () => m.admin_session_revoke_self_excluded(),
	admin_session_revoke_too_many_targets: () => m.admin_session_revoke_too_many_targets(),
	admin_session_revoke_user_not_found: () => m.admin_session_revoke_user_not_found(),
	admin_user_email_conflict: () => m.admin_user_email_conflict(),
	admin_curation_decode_errors: () => m.admin_curation_decode_errors(),
	admin_curation_no_metadata_match: () => m.admin_curation_no_metadata_match(),
	admin_curation_recognition_failed: () => m.admin_curation_recognition_failed(),
	admin_curation_suspect_match: () => m.admin_curation_suspect_match(),
	admin_curation_type_mismatch: () => m.admin_curation_type_mismatch(),
	// Curator per-item codes and the stable failures of bulk match / import.
	admin_curation_duplicate_path: () => m.admin_curation_duplicate_path(),
	admin_curation_finding_not_found: () => m.admin_curation_finding_not_found(),
	admin_curation_foreign_metadata: () => m.admin_curation_foreign_metadata(),
	admin_curation_match_failed: () => m.admin_curation_match_failed(),
	admin_curation_metadata_not_found: () => m.admin_curation_metadata_not_found(),
	admin_curation_probe_failed: () => m.admin_curation_probe_failed(),
	admin_curation_too_many_ids: (inputs) =>
		hasParams(inputs, ["limit"]) ? m.admin_curation_too_many_ids({ limit: String(inputs.limit) }) : null,
	// Merge and split use stable codes for the conflicts a preview can reject.
	metadata_merge_duplicate_source: () => m.metadata_merge_duplicate_source(),
	metadata_merge_episode_conflict: () => m.metadata_merge_episode_conflict(),
	metadata_merge_foreign_source: () => m.metadata_merge_foreign_source(),
	metadata_merge_foreign_target: () => m.metadata_merge_foreign_target(),
	metadata_merge_no_op: () => m.metadata_merge_no_op(),
	metadata_merge_no_sources: () => m.metadata_merge_no_sources(),
	metadata_merge_same_id: () => m.metadata_merge_same_id(),
	metadata_merge_too_many_sources: (inputs) =>
		hasParams(inputs, ["limit"]) ? m.metadata_merge_too_many_sources({ limit: String(inputs.limit) }) : null,
	metadata_split_foreign_metadata: () => m.metadata_split_foreign_metadata(),
	metadata_split_no_files: () => m.metadata_split_no_files(),
	metadata_split_no_op: () => m.metadata_split_no_op(),
	admin_settings_invalid_value: (inputs) =>
		hasParams(inputs, ["key", "min", "max"])
			? m.admin_settings_invalid_value({ key: String(inputs.key), min: String(inputs.min), max: String(inputs.max) })
			: null,
	admin_settings_unknown_key: (inputs) => (hasParams(inputs, ["key"]) ? m.admin_settings_unknown_key({ key: String(inputs.key) }) : null),
	auth_email_registered: () => m.auth_email_registered(),
	auth_setup_token_invalid: () => m.auth_setup_token_invalid(),
	// Stable failures of the saved subtitle-delay endpoints.
	playback_subtitle_delay_out_of_range: (inputs) =>
		hasParams(inputs, ["min", "max"]) ? m.playback_subtitle_delay_out_of_range({ min: String(inputs.min), max: String(inputs.max) }) : null,
	playback_subtitle_delay_id_required: () => m.playback_subtitle_delay_id_required(),
	auth_invalid_credentials: () => m.auth_invalid_credentials(),
	auth_invalid_current_password: () => m.auth_invalid_current_password(),
	auth_invalid_email: () => m.auth_invalid_email(),
	auth_request_rejected: () => m.auth_request_rejected(),
	auth_two_factor_required: () => m.auth_two_factor_required(),
	auth_two_factor_requires_admin: () => m.auth_two_factor_requires_admin(),
	auth_user_banned: () => m.auth_user_banned(),
	auth_weak_password: (inputs) =>
		hasParams(inputs, ["reason"]) && inputs.reason === "common" ? m.auth_weak_password_common() : m.auth_weak_password(),
	conflict: () => m.conflict(),
	database_restore_blocked_active_streams: (inputs) =>
		hasParams(inputs, ["activeStreams"])
			? m.database_restore_blocked_active_streams({ activeStreams: String(inputs.activeStreams) })
			: null,
	database_backup_invalid: () => m.database_backup_invalid(),
	database_backup_not_found: () => m.database_backup_not_found(),
	database_backup_failed: () => m.database_backup_failed(),
	database_restore_invalid_manifest: () => m.database_restore_invalid_manifest(),
	database_restore_newer_schema: (inputs) =>
		hasParams(inputs, ["unknownTags"]) ? m.database_restore_newer_schema({ unknownTags: String(inputs.unknownTags) }) : null,
	database_schema_newer: (inputs) =>
		hasParams(inputs, ["unknownTags"]) ? m.database_schema_newer({ unknownTags: String(inputs.unknownTags) }) : null,
	database_restore_insufficient_disk_space: () => m.database_restore_insufficient_disk_space(),
	database_restore_invalid_path_mapping: (inputs) => {
		if (!hasParams(inputs, ["reason", "path"])) return null;
		const reason = String(inputs.reason);
		const path = String(inputs.path);
		if (reason === "not_absolute") return m.database_restore_invalid_path_mapping_not_absolute({ path });
		if (reason === "traversal") return m.database_restore_invalid_path_mapping_traversal({ path });
		if (reason === "collision") return m.database_restore_invalid_path_mapping_collision({ path });
		if (reason === "overlap") return m.database_restore_invalid_path_mapping_overlap({ path });

		return m.database_restore_invalid_path_mapping({ reason, path });
	},
	progress_transfer_same_profile: () => m.progress_transfer_same_profile(),
	progress_transfer_foreign_profile: (inputs) =>
		hasParams(inputs, ["profileId"]) ? m.progress_transfer_foreign_profile({ profileId: String(inputs.profileId) }) : null,
	progress_transfer_foreign_series: (inputs) =>
		hasParams(inputs, ["metadataId"]) ? m.progress_transfer_foreign_series({ metadataId: String(inputs.metadataId) }) : null,
	progress_transfer_no_progress: () => m.progress_transfer_no_progress(),
	maintenance_confirmation_required: () => m.maintenance_confirmation_required(),
	maintenance_invalid_token: () => m.maintenance_invalid_token(),
	maintenance_token_expired: () => m.maintenance_token_expired(),
	maintenance_token_state_changed: () => m.maintenance_token_state_changed(),
	maintenance_token_wrong_actor: () => m.maintenance_token_wrong_actor(),
	maintenance_status_not_found: () => m.maintenance_status_not_found(),
	database_restore_remap_conflict: () => m.database_restore_remap_conflict(),
	database_restore_remap_failed: () => m.database_restore_remap_failed(),
	backup_targets_invalid: () => m.backup_targets_invalid(),
	backup_target_invalid: (inputs) =>
		hasParams(inputs, ["endpoint", "reason"]) && inputs.reason === "plain_http_endpoint"
			? m.backup_target_invalid_plain_http_endpoint({ endpoint: String(inputs.endpoint) })
			: m.backup_target_invalid(),
	backup_target_unsupported: () => m.backup_target_unsupported(),
	database_backup_upload_disabled: () => m.database_backup_upload_disabled(),
	subtitle_invalid_upload: () => m.subtitle_invalid_upload(),
	plugin_subtitle_provider_disabled: () => m.plugin_subtitle_provider_disabled(),
	validation_invalid_cursor: () => m.validation_invalid_cursor(),
	validation_cursor_not_supported: () => m.validation_cursor_not_supported(),
	validation_fields_too_long: (inputs) => (hasParams(inputs, ["max"]) ? m.validation_fields_too_long({ max: String(inputs.max) }) : null),
	validation_fields_too_many: (inputs) => (hasParams(inputs, ["max"]) ? m.validation_fields_too_many({ max: String(inputs.max) }) : null),
	validation_fields_too_deep: (inputs) => (hasParams(inputs, ["max"]) ? m.validation_fields_too_deep({ max: String(inputs.max) }) : null),
	validation_filter_too_many_values: (inputs) =>
		hasParams(inputs, ["max"]) ? m.validation_filter_too_many_values({ max: String(inputs.max) }) : null,
	download_empty_output: () => m.download_empty_output(),
	download_failed: () => m.download_failed(),
	download_ffmpeg_failed: () => m.download_ffmpeg_failed(),
	download_media_missing: () => m.download_media_missing(),
	library_path_missing: () => m.library_path_missing(),
	library_watcher_error: () => m.library_watcher_error(),
	library_watch_failed: () => m.library_watch_failed(),
	library_errors_check_not_found: () => m.library_errors_check_not_found(),
	download_source_not_mp4: () => m.download_source_not_mp4(),
	download_storage_limit: () => m.download_storage_limit(),
	downloads_disabled: () => m.downloads_disabled(),
	downloads_duration_unknown: () => m.downloads_duration_unknown(),
	downloads_in_progress: () => m.downloads_in_progress(),
	downloads_media_file_required: () => m.downloads_media_file_required(),
	downloads_no_media_file: () => m.downloads_no_media_file(),
	downloads_not_retryable: () => m.downloads_not_retryable(),
	downloads_queue_full: () => m.downloads_queue_full(),
	downloads_quota_exceeded: () => m.downloads_quota_exceeded(),
	downloads_season_exceeds_quota: () => m.downloads_season_exceeds_quota(),
	// Manual viewing errors from the title-history endpoint (the active profile is server-scoped).
	history_entry_episode_mismatch: () => m.history_entry_episode_mismatch(),
	history_entry_future_date: () => m.history_entry_future_date(),
	history_entry_invalid_date: () => m.history_entry_invalid_date(),
	history_entry_media_mismatch: () => m.history_entry_media_mismatch(),
	episode_mismatch: (inputs) =>
		hasParams(inputs, ["recognizedEpisode", "assignedEpisode"])
			? m.episode_mismatch({
					recognizedEpisode: String(inputs.recognizedEpisode),
					assignedEpisode: String(inputs.assignedEpisode),
				})
			: null,
	forbidden: () => m.forbidden(),
	internal: () => m.internal(),
	library_invalid_metadata_language: () => m.library_invalid_metadata_language(),
	library_name_conflict: () => m.library_name_conflict(),
	library_path_conflict: () => m.library_path_conflict(),
	library_path_not_found: () => m.library_path_not_found(),
	low_confidence: (inputs) => (hasParams(inputs, ["percent"]) ? m.low_confidence({ percent: String(inputs.percent) }) : null),
	media_decode_failed: () => m.media_decode_failed(),
	media_file_missing: () => m.media_file_missing(),
	media_probe_failed: () => m.media_probe_failed(),
	media_probe_no_data: () => m.media_probe_no_data(),
	// Playlist codes from the playlists endpoints (`playlists.*` on the wire, normalized to underscores here).
	playlists_limit_reached: (inputs) =>
		hasParams(inputs, ["limit"]) ? m.web_playlists_limit_reached({ limit: String(inputs.limit) }) : null,
	playlists_item_limit_reached: (inputs) =>
		hasParams(inputs, ["limit"]) ? m.web_playlists_item_limit_reached({ limit: String(inputs.limit) }) : null,
	playlists_name_invalid: () => m.web_playlists_name_invalid(),
	playlists_not_found: () => m.web_playlists_not_found(),
	playlists_title_not_found: () => m.web_playlists_title_not_found(),
	playlists_reorder_mismatch: () => m.web_playlists_reorder_mismatch(),
	not_found: () => m.not_found(),
	network_rate_limit_override_invalid: (inputs) => routeOverrideMessage(inputs),
	plugin_load_failed: () => m.plugin_load_failed(),
	plugin_consent_required: () => m.plugin_consent_required(),
	plugin_consent_not_granted: () => m.admin_action_plugin_consent_not_granted(),
	plugin_grant_capability_invalid: (inputs) =>
		hasParams(inputs, ["capability"]) ? m.plugin_grant_capability_invalid({ capability: String(inputs.capability) }) : null,
	plugin_manifest_invalid: () => m.plugin_manifest_invalid(),
	plugin_repository_unavailable: () => m.plugin_repository_unavailable(),
	plugin_server_too_old: () => m.plugin_server_too_old(),
	profile_name_conflict: () => m.profile_name_conflict(),
	auth_admin_profile_restricted: () => m.auth_admin_profile_restricted(),
	profile_switch_locked: () => m.profile_switch_locked(),
	profile_management_restricted: () => m.profile_management_restricted(),
	profile_creation_blocked: () => m.profile_creation_blocked(),
	profile_downloads_blocked: () => m.profile_downloads_blocked(),
	profile_playback_blocked: () => m.profile_playback_blocked(),
	profile_policy_change_needs_profile: () => m.profile_policy_change_needs_profile(),
	profile_policy_unknown: () => m.profile_policy_unknown(),
	profile_policy_name_conflict: () => m.profile_policy_name_conflict(),
	profile_policy_name_required: () => m.profile_policy_name_required(),
	profile_policy_rule_unknown: (inputs) => (hasParams(inputs, ["key"]) ? m.profile_policy_rule_unknown({ key: String(inputs.key) }) : null),
	profile_policy_rule_invalid: (inputs) => (hasParams(inputs, ["key"]) ? m.profile_policy_rule_invalid({ key: String(inputs.key) }) : null),
	profile_pin_required: () => m.profile_pin_required(),
	profile_pin_invalid: (inputs) =>
		inputs?.attemptsRemaining === undefined
			? m.profile_pin_invalid()
			: m.profile_pin_invalid_attempts({ attempts: String(inputs.attemptsRemaining) }),
	profile_pin_locked: (inputs) =>
		hasParams(inputs, ["retryAfterSeconds"])
			? m.profile_pin_locked({ minutes: String(Math.max(1, Math.ceil(Number(inputs.retryAfterSeconds) / 60))) })
			: null,
	rate_limit_exceeded: (inputs) =>
		hasParams(inputs, ["retryAfterSeconds"]) ? m.rate_limit_exceeded({ retryAfterSeconds: String(inputs.retryAfterSeconds) }) : null,
	remote_access_bind_external: (inputs) =>
		hasParams(inputs, ["bindHost"]) ? m.remote_access_bind_external({ bindHost: String(inputs.bindHost) }) : null,
	remote_access_bind_loopback: () => m.remote_access_bind_loopback(),
	remote_access_https_disabled: () => m.remote_access_https_disabled(),
	remote_access_https_enabled: () => m.remote_access_https_enabled(),
	remote_access_https_no_public_url: () => m.remote_access_https_no_public_url(),
	remote_access_public_url_missing: () => m.remote_access_public_url_missing(),
	remote_access_public_url_set: (inputs) =>
		hasParams(inputs, ["publicUrl"]) ? m.remote_access_public_url_set({ publicUrl: String(inputs.publicUrl) }) : null,
	remote_access_reachable_failed: () => m.remote_access_reachable_failed(),
	remote_access_reachable_not_configured: () => m.remote_access_reachable_not_configured(),
	remote_access_reachable_ok: () => m.remote_access_reachable_ok(),
	remote_access_trusted_proxy_missing: () => m.remote_access_trusted_proxy_missing(),
	remote_access_trusted_proxy_set: (inputs) =>
		hasParams(inputs, ["count"]) ? m.remote_access_trusted_proxy_set({ count: String(inputs.count) }) : null,
	request_timeout: () => m.request_timeout(),
	scan_reason_no_metadata_match: () => m.scan_reason_no_metadata_match(),
	scan_reason_probe_failed: () => m.scan_reason_probe_failed(),
	scan_reason_recognition_failed: () => m.scan_reason_recognition_failed(),
	scan_reason_type_mismatch: () => m.scan_reason_type_mismatch(),
	scan_reason_suspect_match: () => m.scan_reason_suspect_match(),
	scan_reason_decode_errors: () => m.scan_reason_decode_errors(),
	// Metadata sidecar files the scanner deliberately skips.
	unsupported_artwork_type: () => m.admin_libraries_ignored_asset_reason_unsupported_artwork(),
	// Trickplay storage migration per-file failure codes.
	trickplay_migration_destination_exists: () => m.admin_derivatives_code_destination_exists(),
	trickplay_migration_failed: () => m.admin_derivatives_code_move_failed(),
	trickplay_migration_manifest_missing: () => m.admin_derivatives_code_manifest_missing(),
	trickplay_migration_unsupported_content_type: () => m.admin_derivatives_code_unsupported_content_type(),
	season_mismatch: (inputs) =>
		hasParams(inputs, ["recognizedSeason", "assignedSeason"])
			? m.season_mismatch({
					recognizedSeason: String(inputs.recognizedSeason),
					assignedSeason: String(inputs.assignedSeason),
				})
			: null,
	stream_creation_throttled: (inputs) =>
		hasParams(inputs, ["retryAfterSeconds"]) ? m.stream_creation_throttled({ retryAfterSeconds: String(inputs.retryAfterSeconds) }) : null,
	stream_limit_reached: (inputs) => (hasParams(inputs, ["limit"]) ? m.stream_limit_reached({ limit: String(inputs.limit) }) : null),
	sequel_mismatch: (inputs) =>
		hasParams(inputs, ["recognizedTitle", "assignedTitle"])
			? m.sequel_mismatch({
					recognizedTitle: String(inputs.recognizedTitle),
					assignedTitle: String(inputs.assignedTitle),
				})
			: null,
	timeout: () => m.timeout(),
	title_mismatch: (inputs) =>
		hasParams(inputs, ["recognizedTitle", "assignedTitle"])
			? m.title_mismatch({
					recognizedTitle: String(inputs.recognizedTitle),
					assignedTitle: String(inputs.assignedTitle),
				})
			: null,
	too_many_requests: () => m.too_many_requests(),
	unauthorized: () => m.unauthorized(),
	update_asset_missing: () => m.update_asset_missing(),
	update_cancelled: () => m.update_cancelled(),
	update_check_failed: () => m.update_check_failed(),
	update_checksum_mismatch: () => m.update_checksum_mismatch(),
	update_checksums_missing: () => m.update_checksums_missing(),
	update_database_integrity_failed: () => m.update_database_integrity_failed(),
	update_contract_mismatch: () => m.update_contract_mismatch(),
	update_install_rollback_failed: () => m.update_install_rollback_failed(),
	update_install_already_running: () => m.update_install_already_running(),
	update_install_failed: () => m.update_install_failed(),
	update_install_unsupported_install_type: () => m.update_install_unsupported_install_type(),
	update_insufficient_disk_space: () => m.update_insufficient_disk_space(),
	update_no_previous_version: () => m.update_no_previous_version(),
	update_no_release_info: () => m.update_no_release_info(),
	update_platform_unsupported: () => m.update_platform_unsupported(),
	update_rate_limited: () => m.update_rate_limited(),
	update_rollback_failed: () => m.update_rollback_failed(),
	update_server_too_old: () => m.update_server_too_old(),
	update_unexpected_layout: () => m.update_unexpected_layout(),
	update_up_to_date: () => m.update_up_to_date(),
	update_blocked_active_streams: (inputs) =>
		hasParams(inputs, ["activeStreams"]) ? m.update_blocked_active_streams({ activeStreams: String(inputs.activeStreams) }) : null,
	update_not_cancellable: () => m.update_not_cancellable(),
	update_not_running: () => m.update_not_running(),
	// Maintenance progress stages sent as codes by restore, settings and update runs.
	restore_validated: () => m.maintenance_stage_restore_validated(),
	restore_staging: () => m.maintenance_stage_restore_staging(),
	restore_remapping: () => m.maintenance_stage_restore_remapping(),
	restore_safety_backup: () => m.maintenance_stage_restore_safety_backup(),
	restore_swap_scheduled: () => m.maintenance_stage_restore_swap_scheduled(),
	restore_restarting: () => m.maintenance_stage_restore_restarting(),
	restore_completed: () => m.maintenance_stage_restore_completed(),
	restore_failed: () => m.maintenance_stage_restore_failed(),
	settings_plan: () => m.maintenance_stage_settings_plan(),
	settings_validate: () => m.maintenance_stage_settings_validate(),
	settings_persist: () => m.maintenance_stage_settings_persist(),
	settings_apply_side_effects: () => m.maintenance_stage_settings_apply_side_effects(),
	settings_completed: () => m.maintenance_stage_settings_completed(),
	settings_failed: () => m.maintenance_stage_settings_failed(),
	rollback_preparing: () => m.maintenance_stage_rollback_preparing(),
	rollback_swapping: () => m.maintenance_stage_rollback_swapping(),
	downloading: () => m.admin_updates_job_downloading(),
	verifying: () => m.admin_updates_job_verifying(),
	extracting: () => m.admin_updates_job_extracting(),
	swapping: () => m.admin_updates_job_swapping(),
	restarting: () => m.admin_updates_job_restarting(),
	completed: () => m.maintenance_progress_completed(),
	failed: () => m.maintenance_progress_failed(),
	cancelled: () => m.maintenance_stage_cancelled(),
	validation: () => m.validation(),
	year_mismatch: (inputs) =>
		hasParams(inputs, ["recognizedYear", "assignedYear", "diff"])
			? m.year_mismatch({
					recognizedYear: String(inputs.recognizedYear),
					assignedYear: String(inputs.assignedYear),
					diff: String(inputs.diff),
				})
			: null,
	plugin_manifest_not_object: () => m.plugin_manifest_not_object(),
	plugin_field_not_object: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_field_not_object({ field: String(inputs.field) }) : null),
	plugin_field_not_array: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_field_not_array({ field: String(inputs.field) }) : null),
	plugin_field_not_string: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_field_not_string({ field: String(inputs.field) }) : null),
	plugin_field_empty: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_field_empty({ field: String(inputs.field) }) : null),
	plugin_field_path_invalid: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_field_path_invalid({ field: String(inputs.field) }) : null,
	plugin_field_path_escapes: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_field_path_escapes({ field: String(inputs.field) }) : null,
	plugin_field_duplicates: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_field_duplicates({ field: String(inputs.field) }) : null),
	plugin_id_invalid: (inputs) => (hasParams(inputs, ["id"]) ? m.plugin_id_invalid({ id: String(inputs.id) }) : null),
	plugin_capabilities_empty: () => m.plugin_capabilities_empty(),
	plugin_capability_unsupported: (inputs) =>
		hasParams(inputs, ["capability"]) ? m.plugin_capability_unsupported({ capability: String(inputs.capability) }) : null,
	plugin_capability_undeclared: (inputs) =>
		hasParams(inputs, ["capability"]) ? m.plugin_capability_undeclared({ capability: String(inputs.capability) }) : null,
	plugin_min_server_version_invalid: (inputs) =>
		hasParams(inputs, ["value"]) ? m.plugin_min_server_version_invalid({ value: String(inputs.value) }) : null,
	plugin_csp_directive_unsupported: (inputs) =>
		hasParams(inputs, ["directive"]) ? m.plugin_csp_directive_unsupported({ directive: String(inputs.directive) }) : null,
	plugin_csp_source_invalid: (inputs) =>
		hasParams(inputs, ["directive", "source"])
			? m.plugin_csp_source_invalid({ directive: String(inputs.directive), source: String(inputs.source) })
			: null,
	plugin_csp_too_many_sources: (inputs) => (hasParams(inputs, ["max"]) ? m.plugin_csp_too_many_sources({ max: String(inputs.max) }) : null),
	plugin_config_not_object: () => m.plugin_config_not_object(),
	plugin_config_invalid: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_config_invalid({ field: String(inputs.field) }) : m.admin_plugins_config_field_error(),
	plugin_manifest_missing: () => m.plugin_manifest_missing(),
	plugin_ui_manifest_not_object: () => m.plugin_ui_manifest_not_object(),
	plugin_ui_field_not_object: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_field_not_object({ field: String(inputs.field) }) : null,
	plugin_ui_field_not_array: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_field_not_array({ field: String(inputs.field) }) : null,
	plugin_ui_string_array_invalid: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_string_array_invalid({ field: String(inputs.field) }) : null,
	plugin_ui_field_empty: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_ui_field_empty({ field: String(inputs.field) }) : null),
	plugin_ui_field_invalid: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_ui_field_invalid({ field: String(inputs.field) }) : null),
	plugin_ui_field_unsupported: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_field_unsupported({ field: String(inputs.field) }) : null,
	plugin_ui_entry_not_object: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_entry_not_object({ field: String(inputs.field) }) : null,
	plugin_ui_duplicate_id: (inputs) =>
		hasParams(inputs, ["field", "id"]) ? m.plugin_ui_duplicate_id({ field: String(inputs.field), id: String(inputs.id) }) : null,
	plugin_ui_too_many_fields: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_too_many_fields({ field: String(inputs.field) }) : null,
	plugin_ui_nesting_too_deep: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_nesting_too_deep({ field: String(inputs.field) }) : null,
	plugin_ui_too_many_nodes: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_ui_too_many_nodes({ field: String(inputs.field) }) : null),
	plugin_ui_url_invalid: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_ui_url_invalid({ field: String(inputs.field) }) : null),
	plugin_ui_path_invalid: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_ui_path_invalid({ field: String(inputs.field) }) : null),
	plugin_ui_schema_ref_missing: (inputs) =>
		hasParams(inputs, ["field", "ref"]) ? m.plugin_ui_schema_ref_missing({ field: String(inputs.field), ref: String(inputs.ref) }) : null,
	plugin_ui_element_tag_invalid: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_element_tag_invalid({ field: String(inputs.field) }) : null,
	plugin_ui_element_source_invalid: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_element_source_invalid({ field: String(inputs.field) }) : null,
	plugin_ui_page_path_invalid: (inputs) =>
		hasParams(inputs, ["page"]) ? m.plugin_ui_page_path_invalid({ page: String(inputs.page) }) : null,
	plugin_ui_page_nav_invalid: (inputs) =>
		hasParams(inputs, ["page"]) ? m.plugin_ui_page_nav_invalid({ page: String(inputs.page) }) : null,
	plugin_ui_dialog_size_invalid: (inputs) =>
		hasParams(inputs, ["dialog"]) ? m.plugin_ui_dialog_size_invalid({ dialog: String(inputs.dialog) }) : null,
	plugin_ui_tab_host_unsupported: (inputs) =>
		hasParams(inputs, ["host"]) ? m.plugin_ui_tab_host_unsupported({ host: String(inputs.host) }) : null,
	plugin_ui_tab_host_mismatch: (inputs) =>
		hasParams(inputs, ["tab", "host"]) ? m.plugin_ui_tab_host_mismatch({ tab: String(inputs.tab), host: String(inputs.host) }) : null,
	plugin_ui_page_unknown: (inputs) => (hasParams(inputs, ["page"]) ? m.plugin_ui_page_unknown({ page: String(inputs.page) }) : null),
	plugin_ui_dialog_unknown: (inputs) =>
		hasParams(inputs, ["dialog"]) ? m.plugin_ui_dialog_unknown({ dialog: String(inputs.dialog) }) : null,
	plugin_ui_slot_unsupported: (inputs) =>
		hasParams(inputs, ["slot"]) ? m.plugin_ui_slot_unsupported({ slot: String(inputs.slot) }) : null,
	plugin_ui_slot_element_required: (inputs) =>
		hasParams(inputs, ["slot"]) ? m.plugin_ui_slot_element_required({ slot: String(inputs.slot) }) : null,
	plugin_ui_slot_entry_ambiguous: (inputs) =>
		hasParams(inputs, ["slot"]) ? m.plugin_ui_slot_entry_ambiguous({ slot: String(inputs.slot) }) : null,
	plugin_ui_action_type_missing: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_action_type_missing({ field: String(inputs.field) }) : null,
	plugin_ui_action_type_unsupported: (inputs) =>
		hasParams(inputs, ["field", "type"])
			? m.plugin_ui_action_type_unsupported({ field: String(inputs.field), type: String(inputs.type) })
			: null,
	plugin_ui_data_too_many_sources: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_data_too_many_sources({ field: String(inputs.field) }) : null,
	plugin_ui_option_value_invalid: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_option_value_invalid({ field: String(inputs.field) }) : null,
	plugin_ui_characters_unsupported: (inputs) =>
		hasParams(inputs, ["field", "value"])
			? m.plugin_ui_characters_unsupported({ field: String(inputs.field), value: String(inputs.value) })
			: null,
	plugin_ui_locale_text_invalid: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_locale_text_invalid({ field: String(inputs.field) }) : null,
	plugin_ui_field_not_string: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_field_not_string({ field: String(inputs.field) }) : null,
	plugin_ui_field_path_invalid: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_field_path_invalid({ field: String(inputs.field) }) : null,
	plugin_ui_field_path_escapes: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_field_path_escapes({ field: String(inputs.field) }) : null,
	plugin_ui_field_duplicates: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_ui_field_duplicates({ field: String(inputs.field) }) : null,
	auth_not_allowed: () => m.auth_not_allowed(),
	auth_not_found: () => m.auth_not_found(),
	auth_provider_failed: () => m.auth_provider_failed(),
	plugin_blobs_storage_failed: () => m.plugin_blobs_storage_failed(),
	file_wait_timeout: () => m.file_wait_timeout(),
	plugin_ui_level_invalid: (inputs) => (hasParams(inputs, ["field"]) ? m.plugin_ui_level_invalid({ field: String(inputs.field) }) : null),
	metadata_providers_unknown: (inputs) =>
		hasParams(inputs, ["providers"]) ? m.metadata_providers_unknown({ providers: String(inputs.providers) }) : null,
	plugin_blobs_quota_exceeded: (inputs) =>
		hasParams(inputs, ["maxBytes"]) ? m.plugin_blobs_quota_exceeded({ maxBytes: String(inputs.maxBytes) }) : null,
	plugin_capability_not_granted: () => m.plugin_capability_not_granted(),
	plugin_hook_rejected: () => m.plugin_hook_rejected(),
	plugin_operation_rejected: () => m.plugin_operation_rejected(),
	plugin_contributions_mismatch: () => m.plugin_contributions_mismatch(),
	plugin_http_host_not_allowed: () => m.plugin_http_host_not_allowed(),
	plugin_http_host_not_declared: (inputs) =>
		hasParams(inputs, ["host"]) ? m.plugin_http_host_not_declared({ host: String(inputs.host) }) : null,
	plugin_http_private_address: () => m.plugin_http_private_address(),
	plugin_http_rate_limited: () => m.plugin_http_rate_limited(),
	plugin_profile_policy_context_required: () => m.plugin_profile_policy_context_required(),
	plugin_profile_policy_profile_forbidden: () => m.plugin_profile_policy_profile_forbidden(),
	plugin_storage_quota_exceeded: (inputs) =>
		hasParams(inputs, ["maxBytes"]) ? m.plugin_storage_quota_exceeded({ maxBytes: String(inputs.maxBytes) }) : null,
	plugin_job_invalid: (inputs) => (hasParams(inputs, ["plugin"]) ? m.plugin_job_invalid({ plugin: String(inputs.plugin) }) : null),
	plugin_job_name_required: () => m.plugin_job_name_required(),
	plugin_job_handler_missing: (inputs) =>
		hasParams(inputs, ["plugin", "job"]) ? m.plugin_job_handler_missing({ plugin: String(inputs.plugin), job: String(inputs.job) }) : null,
	media_file_not_found: () => m.media_file_not_found(),
	provider_search_id_incomplete: () => m.provider_search_id_incomplete(),
	provider_search_query_missing: () => m.provider_search_query_missing(),
	provider_unavailable: (inputs) =>
		hasParams(inputs, ["provider"]) ? m.provider_unavailable({ provider: String(inputs.provider) }) : null,
	plugin_catalog_not_json: () => m.plugin_catalog_not_json(),
	plugin_catalog_not_object: () => m.plugin_catalog_not_object(),
	plugin_catalog_field_not_array: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_catalog_field_not_array({ field: String(inputs.field) }) : null,
	plugin_catalog_too_many_plugins: (inputs) =>
		hasParams(inputs, ["max"]) ? m.plugin_catalog_too_many_plugins({ max: String(inputs.max) }) : null,
	plugin_catalog_api_version_unsupported: (inputs) =>
		hasParams(inputs, ["version", "expected"])
			? m.plugin_catalog_api_version_unsupported({ version: String(inputs.version), expected: String(inputs.expected) })
			: null,
	plugin_catalog_field_invalid: (inputs) =>
		hasParams(inputs, ["field"]) ? m.plugin_catalog_field_invalid({ field: String(inputs.field) }) : null,
	plugin_catalog_entry_not_object: (inputs) =>
		hasParams(inputs, ["index"]) ? m.plugin_catalog_entry_not_object({ index: String(inputs.index) }) : null,
	plugin_catalog_entry_invalid: (inputs) =>
		hasParams(inputs, ["index", "field"])
			? m.plugin_catalog_entry_invalid({ index: String(inputs.index), field: String(inputs.field) })
			: null,
	plugin_catalog_id_invalid: (inputs) =>
		hasParams(inputs, ["index"]) ? m.plugin_catalog_id_invalid({ index: String(inputs.index) }) : null,
	plugin_catalog_category_invalid: (inputs) =>
		hasParams(inputs, ["index", "categories"])
			? m.plugin_catalog_category_invalid({ index: String(inputs.index), categories: String(inputs.categories) })
			: null,
	plugin_catalog_versions_not_array: (inputs) =>
		hasParams(inputs, ["index"]) ? m.plugin_catalog_versions_not_array({ index: String(inputs.index) }) : null,
	plugin_catalog_versions_too_many: (inputs) =>
		hasParams(inputs, ["index", "max"])
			? m.plugin_catalog_versions_too_many({ index: String(inputs.index), max: String(inputs.max) })
			: null,
	plugin_catalog_version_entry_invalid: (inputs) =>
		hasParams(inputs, ["index"]) ? m.plugin_catalog_version_entry_invalid({ index: String(inputs.index) }) : null,
	plugin_catalog_version_duplicate: (inputs) =>
		hasParams(inputs, ["index", "version"])
			? m.plugin_catalog_version_duplicate({ index: String(inputs.index), version: String(inputs.version) })
			: null,
	plugin_repository_url_invalid: () => m.plugin_repository_url_invalid(),
	plugin_repository_not_found: () => m.plugin_repository_not_found(),
	plugin_repository_save_failed: () => m.plugin_repository_save_failed(),
	plugin_not_in_repository: (inputs) =>
		hasParams(inputs, ["plugin"]) ? m.plugin_not_in_repository({ plugin: String(inputs.plugin) }) : null,
	plugin_not_installed: (inputs) => (hasParams(inputs, ["plugin"]) ? m.plugin_not_installed({ plugin: String(inputs.plugin) }) : null),
	plugin_repository_fetch_failed: (inputs) =>
		hasParams(inputs, ["status"]) ? m.plugin_repository_fetch_failed({ status: String(inputs.status) }) : null,
	plugin_repository_too_large: () => m.plugin_repository_too_large(),
	plugin_download_failed: () => m.plugin_download_failed(),
	plugin_download_failed_http: (inputs) =>
		hasParams(inputs, ["status"]) ? m.plugin_download_failed_http({ status: String(inputs.status) }) : null,
	plugin_download_empty: () => m.plugin_download_empty(),
	plugin_package_too_large: (inputs) =>
		hasParams(inputs, ["maxBytes"]) ? m.plugin_package_too_large({ maxBytes: String(inputs.maxBytes) }) : null,
	plugin_package_unpacked_too_large: () => m.plugin_package_unpacked_too_large(),
	plugin_checksum_mismatch: () => m.plugin_checksum_mismatch(),
	plugin_archive_format_unsupported: () => m.plugin_archive_format_unsupported(),
	plugin_package_path_unsafe: (inputs) =>
		hasParams(inputs, ["path"]) ? m.plugin_package_path_unsafe({ path: String(inputs.path) }) : null,
	plugin_package_symlink_invalid: (inputs) =>
		hasParams(inputs, ["path"]) ? m.plugin_package_symlink_invalid({ path: String(inputs.path) }) : null,
	plugin_package_entry_unsupported: (inputs) =>
		hasParams(inputs, ["path"]) ? m.plugin_package_entry_unsupported({ path: String(inputs.path) }) : null,
	plugin_archive_truncated: () => m.plugin_archive_truncated(),
	plugin_archive_invalid: () => m.plugin_archive_invalid(),
	plugin_entry_missing: () => m.plugin_entry_missing(),
	plugin_ui_manifest_invalid: () => m.plugin_ui_manifest_invalid(),
	plugin_version_downgrade: (inputs) =>
		hasParams(inputs, ["installed", "version"])
			? m.plugin_version_downgrade({ installed: String(inputs.installed), version: String(inputs.version) })
			: null,
	plugin_scheduled_task_invalid: () => m.plugin_scheduled_task_invalid(),
	plugin_job_duplicate: (inputs) => (hasParams(inputs, ["job"]) ? m.plugin_job_duplicate({ job: String(inputs.job) }) : null),
	plugin_route_duplicate: (inputs) =>
		hasParams(inputs, ["method", "path"]) ? m.plugin_route_duplicate({ method: String(inputs.method), path: String(inputs.path) }) : null,
	plugin_scheduled_task_failed: (inputs) =>
		hasParams(inputs, ["plugin"]) ? m.plugin_scheduled_task_failed({ plugin: String(inputs.plugin) }) : null,
	plugin_job_not_registered: (inputs) => (hasParams(inputs, ["job"]) ? m.plugin_job_not_registered({ job: String(inputs.job) }) : null),
	plugin_scope_not_bound: () => m.plugin_scope_not_bound(),
	plugin_lockfile_invalid: () => m.plugin_lockfile_invalid(),
	plugin_already_installed: (inputs) =>
		hasParams(inputs, ["plugin"]) ? m.plugin_already_installed({ plugin: String(inputs.plugin) }) : null,
	plugin_lockfile_entry_unsafe: (inputs) =>
		hasParams(inputs, ["plugin"]) ? m.plugin_lockfile_entry_unsafe({ plugin: String(inputs.plugin) }) : null,
	plugin_directory_escape: (inputs) =>
		hasParams(inputs, ["plugin"]) ? m.plugin_directory_escape({ plugin: String(inputs.plugin) }) : null,
	plugin_config_too_large: (inputs) =>
		hasParams(inputs, ["maxBytes"]) ? m.plugin_config_too_large({ maxBytes: String(inputs.maxBytes) }) : null,
	plugin_config_directory_invalid: () => m.plugin_config_directory_invalid(),
	plugin_manifest_changed: () => m.plugin_manifest_changed(),
	plugin_integrity_mismatch: (inputs) =>
		hasParams(inputs, ["plugin"]) ? m.plugin_integrity_mismatch({ plugin: String(inputs.plugin) }) : null,
	plugin_source_missing: () => m.plugin_source_missing(),
	plugin_source_overlaps_plugins_directory: () => m.plugin_source_overlaps_plugins_directory(),
	plugin_export_missing: (inputs) => (hasParams(inputs, ["plugin"]) ? m.plugin_export_missing({ plugin: String(inputs.plugin) }) : null),
	plugin_export_invalid: (inputs) => (hasParams(inputs, ["plugin"]) ? m.plugin_export_invalid({ plugin: String(inputs.plugin) }) : null),
	plugin_already_registered: (inputs) =>
		hasParams(inputs, ["plugin"]) ? m.plugin_already_registered({ plugin: String(inputs.plugin) }) : null,
	plugin_state_invalid: (inputs) => (hasParams(inputs, ["plugin"]) ? m.plugin_state_invalid({ plugin: String(inputs.plugin) }) : null),
	plugin_element_conflict: (inputs) =>
		hasParams(inputs, ["plugin", "otherPlugin", "tag"])
			? m.plugin_element_conflict({ plugin: String(inputs.plugin), otherPlugin: String(inputs.otherPlugin), tag: String(inputs.tag) })
			: null,
	plugin_not_registered: (inputs) => (hasParams(inputs, ["plugin"]) ? m.plugin_not_registered({ plugin: String(inputs.plugin) }) : null),
	plugin_entity_conflict: (inputs) =>
		hasParams(inputs, ["id", "plugin"]) ? m.plugin_entity_conflict({ id: String(inputs.id), plugin: String(inputs.plugin) }) : null,
	plugin_entity_invalid: () => m.plugin_entity_invalid(),
	plugin_entity_duplicate: (inputs) => (hasParams(inputs, ["id"]) ? m.plugin_entity_duplicate({ id: String(inputs.id) }) : null),
	plugin_not_found: () => m.plugin_not_found(),
	plugin_access_policy_id_required: () => m.plugin_access_policy_id_required(),
	plugin_access_policy_duplicate: (inputs) =>
		hasParams(inputs, ["policy"]) ? m.plugin_access_policy_duplicate({ policy: String(inputs.policy) }) : null,
	plugin_artifact_candidate_invalid: () => m.plugin_artifact_candidate_invalid(),
	plugin_route_conflict: (inputs) =>
		hasParams(inputs, ["method", "path"]) ? m.plugin_route_conflict({ method: String(inputs.method), path: String(inputs.path) }) : null,
	plugin_route_response_invalid: () => m.plugin_route_response_invalid(),
	plugin_route_response_schema: () => m.plugin_route_response_schema(),
	plugin_route_method_unsupported: () => m.plugin_route_method_unsupported(),
	plugin_registration_limit_analyzers: () => m.plugin_registration_limit_analyzers(),
	plugin_registration_limit_jobs: () => m.plugin_registration_limit_jobs(),
	plugin_registration_limit_providers: () => m.plugin_registration_limit_providers(),
	plugin_registration_limit_routes: () => m.plugin_registration_limit_routes(),
	plugin_registration_limit_scheduled_tasks: () => m.plugin_registration_limit_scheduled_tasks(),
	plugin_registration_limit_subtitle_providers: () => m.plugin_registration_limit_subtitle_providers(),
	plugin_route_access_invalid: () => m.plugin_route_access_invalid(),
	plugin_route_handler_missing: () => m.plugin_route_handler_missing(),
	plugin_route_path_invalid: () => m.plugin_route_path_invalid(),
	plugin_route_not_found: () => m.plugin_route_not_found(),
	plugin_route_forbidden: () => m.plugin_route_forbidden(),
	plugin_route_request_invalid: () => m.plugin_route_request_invalid(),
	auth_required: () => m.auth_required(),
	logs_file_not_found: () => m.logs_file_not_found(),
	logs_read_failed: () => m.logs_read_failed(),
	logs_delete_failed: () => m.logs_delete_failed(),
	auth_setup_user_missing: () => m.auth_setup_user_missing(),
	setup_remote_not_allowed: () => m.setup_remote_not_allowed(),
	metadata_provider_not_found: () => m.metadata_provider_not_found(),
	metadata_provider_not_linked: () => m.metadata_provider_not_linked(),
	metadata_create_failed: () => m.metadata_create_failed(),
	metadata_merge_type_mismatch: () => m.metadata_merge_type_mismatch(),
	metadata_not_found: () => m.metadata_not_found(),
	library_path_required: () => m.library_path_required(),
	media_file_marker_range_invalid: () => m.media_file_marker_range_invalid(),
	media_file_path_required: () => m.media_file_path_required(),
	media_file_disabled: () => m.media_file_disabled(),
	downloads_create_failed: () => m.downloads_create_failed(),
	downloads_bulk_failed: () => m.downloads_bulk_failed(),
	person_not_found: () => m.person_not_found(),
	season_not_found: () => m.season_not_found(),
	episode_not_found: () => m.episode_not_found(),
	profile_not_found: () => m.profile_not_found(),
	profile_not_owned: () => m.profile_not_owned(),
	images_not_found: () => m.images_not_found(),
	images_save_failed: () => m.images_save_failed(),
	images_download_failed: () => m.images_download_failed(),
	images_format_unrecognized: () => m.images_format_unrecognized(),
	images_optimized_invalid: () => m.images_optimized_invalid(),
	images_unsupported_format: () => m.images_unsupported_format(),
	images_unreadable: () => m.images_unreadable(),
	image_write_failed: () => m.image_write_failed(),
	images_processing_kind_unknown: () => m.images_processing_kind_unknown(),
	notifications_create_failed: () => m.notifications_create_failed(),
	worker_operation_create_failed: () => m.worker_operation_create_failed(),
	worker_enqueue_failed: () => m.worker_enqueue_failed(),
	worker_operation_not_found: () => m.worker_operation_not_found(),
	worker_operation_cancelled: () => m.worker_operation_cancelled(),
	worker_dependency_invalid: () => m.worker_dependency_invalid(),
	worker_dependency_self: () => m.worker_dependency_self(),
	worker_dependency_not_found: () => m.worker_dependency_not_found(),
	worker_dependency_other_operation: () => m.worker_dependency_other_operation(),
	worker_operation_not_cancelled: () => m.worker_operation_not_cancelled(),
	worker_nothing_to_resume: () => m.worker_nothing_to_resume(),
	worker_not_found: () => m.worker_not_found(),
	worker_already_registered: () => m.worker_already_registered(),
	worker_runtime_unavailable: () => m.worker_runtime_unavailable(),
	worker_manual_task_active: () => m.worker_manual_task_active(),
	worker_schedule_time_invalid: () => m.worker_schedule_time_invalid(),
	worker_schedule_day_invalid: () => m.worker_schedule_day_invalid(),
	worker_schedule_interval_invalid: () => m.worker_schedule_interval_invalid(),
	worker_operation_conflict: () => m.worker_operation_conflict(),
	worker_cron_invalid: (inputs) =>
		hasParams(inputs, ["expression"]) ? m.worker_cron_invalid({ expression: String(inputs.expression) }) : null,
	ffmpeg_timeout: () => m.ffmpeg_timeout(),
	media_tools_missing: (inputs) => (hasParams(inputs, ["tools"]) ? m.media_tools_missing({ tools: String(inputs.tools) }) : null),
	subtitle_not_found: () => m.subtitle_not_found(),
	subtitle_source_invalid: () => m.subtitle_source_invalid(),
	subtitle_type_mismatch: () => m.subtitle_type_mismatch(),
	sidecar_path_outside_library: () => m.sidecar_path_outside_library(),
	sidecar_path_invalid: () => m.sidecar_path_invalid(),
	sidecar_document_too_large: (inputs) =>
		hasParams(inputs, ["maxMb"]) ? m.sidecar_document_too_large({ maxMb: String(inputs.maxMb) }) : null,
	stream_session_exists: () => m.stream_session_exists(),
	stream_session_not_found: () => m.stream_session_not_found(),
	stream_session_released: () => m.stream_session_released(),
	stream_start_failed: () => m.stream_start_failed(),
	stream_segment_removed: () => m.stream_segment_removed(),
	stream_segment_name_invalid: () => m.stream_segment_name_invalid(),
	stream_segment_obsolete: () => m.stream_segment_obsolete(),
	stream_segment_not_found: () => m.stream_segment_not_found(),
	stream_not_ready: () => m.stream_not_ready(),
	stream_idempotency_conflict: () => m.stream_idempotency_conflict(),
	stream_id_invalid: () => m.stream_id_invalid(),
	stream_session_expired: () => m.stream_session_expired(),
	stream_session_not_owned: () => m.stream_session_not_owned(),
	stream_plugin_denied: (inputs) => (hasParams(inputs, ["reason"]) ? m.stream_plugin_denied({ reason: String(inputs.reason) }) : null),
	// Quick Connect, cast and push refusals. The pages send Quick Connect codes that belong to the other flow there instead.
	quick_connect_code_requires_authorize: () => m.quick_connect_code_requires_authorize(),
	quick_connect_code_requires_redeem: () => m.quick_connect_code_requires_redeem(),
	quick_connect_network_mismatch: () => m.quick_connect_network_mismatch(),
	cast_disabled: () => m.cast_disabled(),
	cast_link_expired: () => m.cast_link_expired(),
	cast_link_invalid: () => m.cast_link_invalid(),
	cast_link_mismatch: () => m.cast_link_mismatch(),
	notifications_push_disabled: () => m.notifications_push_disabled(),
} satisfies Record<string, CatalogMessage>;

let messageCatalog: Map<string, CatalogMessage> | null = null;

/** Lazily builds a runtime index over the dynamically reachable messages. */
function getCatalog(): Map<string, CatalogMessage> {
	messageCatalog ??= new Map(Object.entries(dynamicMessages));

	return messageCatalog;
}

/**
 * Runtime lookup for message codes that arrive as strings (server error codes,
 * warning payloads). Returns the raw code when no message exists — same
 * contract the old `t()` had.
 */
export function translateByKey(code: string, params?: MessageParams): string {
	const normalizedCode = code.replace(/[.-]/g, "_").toLowerCase();
	return getCatalog().get(normalizedCode)?.(params) ?? code;
}

function isMessageParamValue(value: unknown): value is MessageParams[string] {
	return typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null;
}

function normalizeParams(params: unknown): MessageParams | undefined {
	if (params && typeof params === "object") {
		return Object.fromEntries(
			Object.entries(params).filter((entry): entry is [string, MessageParams[string]] => isMessageParamValue(entry[1])),
		);
	}

	return undefined;
}

/**
 * The text for a stored or reported error code; the fallback when the website has no message for it,
 * or when the code needs parameters that were not given.
 */
export function translateCode(code: string | null | undefined, fallback: string, params?: MessageParams): string {
	if (!code) return fallback;

	const translated = translateByKey(code, params);

	return translated === code ? fallback : translated;
}

/**
 * Best-effort human message for any thrown value; always returns something. An Error's own message is English and can
 * carry a request address, so it is never shown: the translated fallback is.
 */
export function translateError(error: unknown, fallback: string): string {
	if (error && typeof error === "object") {
		const candidate = error as { code?: unknown; params?: unknown };
		if (typeof candidate.code === "string") {
			const translated = translateByKey(candidate.code, normalizeParams(candidate.params));
			if (translated !== candidate.code) return translated;
		}
	}

	return fallback;
}
