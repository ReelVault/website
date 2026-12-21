import type { QueryClient } from "@tanstack/react-query";

import { adminKeys, pluginKeys } from "../utils/query-keys";

/**
 * Enabling, disabling, reloading, pinning or changing a plugin's CSP changes
 * the installed status list and the UI slots it contributes — the same pair
 * the realtime plugin:enabled/disabled handler refreshes. Plugin search and
 * pre-roll caches belong to individual providers and are not affected.
 */
export async function invalidateInstalledPluginQueries(queryClient: QueryClient): Promise<void> {
	await Promise.all([
		queryClient.invalidateQueries({ queryKey: adminKeys.plugins() }),
		queryClient.invalidateQueries({ queryKey: pluginKeys.list() }),
		queryClient.invalidateQueries({ queryKey: pluginKeys.uiManifest() }),
	]);
}

/** Installing or uninstalling also changes the catalog entries' installed state. */
export async function invalidateCatalogPluginQueries(queryClient: QueryClient): Promise<void> {
	await Promise.all([invalidateInstalledPluginQueries(queryClient), queryClient.invalidateQueries({ queryKey: pluginKeys.catalog() })]);
}
