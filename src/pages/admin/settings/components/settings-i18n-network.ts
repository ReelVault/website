import { m } from "@/paraglide/messages";
import { registerSettingTranslations, type SettingTranslation } from "./settings-i18n-registry";

/** Network setting labels/descriptions. Importing this slice registers it, so only the active tab's messages ship with that tab. */
export const NETWORK_TRANSLATIONS: Record<string, SettingTranslation> = {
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
};

registerSettingTranslations(NETWORK_TRANSLATIONS);
