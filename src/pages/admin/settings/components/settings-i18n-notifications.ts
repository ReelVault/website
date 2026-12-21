import { m } from "@/paraglide/messages";

import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Notifications setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const NOTIFICATIONS_TRANSLATIONS: Record<string, SettingTranslation> = {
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
};

registerSettingTranslations(NOTIFICATIONS_TRANSLATIONS);
