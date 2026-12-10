import { m } from "@/paraglide/messages";
import { type CatalogMessage, hasParams, type MessageParams } from "./translate-live-activity";

/**
 * Messages that UI loaded on every signed-in page resolves from runtime codes: the notification bell (memory and
 * disk alerts) and the server's action decisions (`actions.<name>.reason`). The full error catalog in
 * `translate-error.ts` is several times larger and spreads this record, so every code here also works there.
 * A new action reason or resource alert from the server belongs in this file, not only in the full catalog:
 * `translateCoreKey` does not consult it.
 */
export const coreMessages: Record<string, CatalogMessage> = {
	// Memory and disk alerts: the server's message key arrives in `title` and the reading in `data.percent`.
	system_disk_low: (inputs) =>
		hasParams(inputs, ["percent"]) ? m.notification_resource_disk_low({ percent: String(inputs.percent) }) : null,
	system_memory_critical: (inputs) =>
		hasParams(inputs, ["percent"]) ? m.notification_resource_memory_critical({ percent: String(inputs.percent) }) : null,
	system_memory_high: (inputs) =>
		hasParams(inputs, ["percent"]) ? m.notification_resource_memory_high({ percent: String(inputs.percent) }) : null,
	// Server-owned action reasons on admin DTOs and on the details view.
	permission_denied: () => m.admin_action_permission_denied(),
	user_self: () => m.admin_action_user_self(),
	user_last_admin: () => m.admin_action_user_last_admin(),
	plugin_pinned: () => m.admin_action_plugin_pinned(),
	plugin_disabled: () => m.admin_action_plugin_disabled(),
	plugin_incompatible: () => m.admin_action_plugin_incompatible(),
	update_active_streams: () => m.admin_action_update_active_streams(),
	update_no_update: () => m.admin_action_update_no_update(),
	update_cancel_unavailable: () => m.admin_action_update_cancel_unavailable(),
	download_cancel_unavailable: () => m.admin_action_download_cancel_unavailable(),
	download_not_retryable: () => m.admin_action_download_not_retryable(),
	play_no_files: () => m.admin_media_no_files(),
	play_unavailable: () => m.media_file_disabled(),
	play_profile_required: () => m.auth_required(),
	download_disabled: () => m.downloads_disabled(),
	download_no_files: () => m.admin_media_no_files(),
	download_unavailable: () => m.download_media_missing(),
	download_profile_required: () => m.auth_required(),
};

/** Resolves a core code such as `system.memory_high` or `play.no_files`; unknown codes come back unchanged. */
export function translateCoreKey(code: string, params?: MessageParams): string {
	const normalizedCode = code.replace(/[.-]/g, "_").toLowerCase();

	return coreMessages[normalizedCode]?.(params) ?? code;
}
