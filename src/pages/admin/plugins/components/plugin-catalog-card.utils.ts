import type { PluginCatalogEntry } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";

const CATEGORY_LABEL_KEYS = {
	metadata: m.admin_plugins_category_metadata,
	subtitles: m.admin_plugins_category_subtitles,
	automation: m.admin_plugins_category_automation,
	integrations: m.admin_plugins_category_integrations,
	ui: m.admin_plugins_category_ui,
	other: m.admin_plugins_category_other,
} as const;

export function pluginCatalogCategoryLabel(category: PluginCatalogEntry["category"]): string {
	return CATEGORY_LABEL_KEYS[category]();
}
