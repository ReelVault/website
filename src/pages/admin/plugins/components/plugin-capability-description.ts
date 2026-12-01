import { m } from "@/paraglide/messages";

/** Short, localized explanations of the capability names a plugin manifest can declare. */
const descriptions: Record<string, () => string> = {
	metadataProvider: () => m.admin_plugins_capability_metadata_provider(),
	providerAccess: () => m.admin_plugins_capability_provider_access(),
	subtitleProvider: () => m.admin_plugins_capability_subtitle_provider(),
	mediaAnalyzer: () => m.admin_plugins_capability_media_analyzer(),
	mediaRead: () => m.admin_plugins_capability_media_read(),
	mediaWrite: () => m.admin_plugins_capability_media_write(),
	metadataRead: () => m.admin_plugins_capability_metadata_read(),
	metadataWrite: () => m.admin_plugins_capability_metadata_write(),
	historyRead: () => m.admin_plugins_capability_history_read(),
	artifactsRead: () => m.admin_plugins_capability_artifacts_read(),
	artifactsWrite: () => m.admin_plugins_capability_artifacts_write(),
	ffmpegRun: () => m.admin_plugins_capability_ffmpeg_run(),
	markers: () => m.admin_plugins_capability_markers(),
	jobs: () => m.admin_plugins_capability_jobs(),
	eventHandler: () => m.admin_plugins_capability_event_handler(),
	realtimeRooms: () => m.admin_plugins_capability_realtime_rooms(),
	storage: () => m.admin_plugins_capability_storage(),
	httpRoute: () => m.admin_plugins_capability_http_route(),
	httpPublicRoute: () => m.admin_plugins_capability_http_public_route(),
	accessPolicy: () => m.admin_plugins_capability_access_policy(),
	notification: () => m.admin_plugins_capability_notification(),
	notificationChannel: () => m.admin_plugins_capability_notification_channel(),
	httpFetch: () => m.admin_plugins_capability_http_fetch(),
	playbackAuthorize: () => m.admin_plugins_capability_playback_authorize(),
	authProvider: () => m.admin_plugins_capability_auth_provider(),
	searchHooks: () => m.admin_plugins_capability_search_hooks(),
	discoveryHooks: () => m.admin_plugins_capability_discovery_hooks(),
	pluginService: () => m.admin_plugins_capability_plugin_service(),
	profilePolicy: () => m.admin_plugins_capability_profile_policy(),
};

/** A known capability gets its explanation; an unknown wire value stays readable. */
export function capabilityDescription(capability: string): string {
	const describe = descriptions[capability];

	return describe ? describe() : capability;
}
