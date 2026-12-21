import { describe, expect, test } from "bun:test";

import { QueryClient } from "@tanstack/react-query";

import { invalidateCatalogPluginQueries, invalidateInstalledPluginQueries } from "@/client/hooks/plugin-cache-invalidation";
import { adminKeys, pluginKeys } from "@/client/utils/query-keys";

/** One seeded query per key factory the plugin pages can hold. */
const PLUGIN_QUERY_KEYS = {
	adminPlugins: adminKeys.plugins(),
	list: pluginKeys.list(),
	uiManifest: pluginKeys.uiManifest(),
	catalog: pluginKeys.catalog(),
	repositories: pluginKeys.repositories(),
	search: pluginKeys.search("provider", "term"),
	preRoll: pluginKeys.playbackPreRoll("provider", "media-file"),
} as const;

function seededClient(): QueryClient {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	for (const key of Object.values(PLUGIN_QUERY_KEYS)) client.setQueryData(key, "seed");

	return client;
}

function invalidatedNames(client: QueryClient): string[] {
	return Object.entries(PLUGIN_QUERY_KEYS)
		.filter(([, key]) => client.getQueryState(key)?.isInvalidated === true)
		.map(([name]) => name);
}

describe("plugin invalidation fanout", () => {
	test("the previous broad invalidation marked every plugin cache stale", async () => {
		const client = seededClient();
		await Promise.all([
			client.invalidateQueries({ queryKey: pluginKeys.all }),
			client.invalidateQueries({ queryKey: adminKeys.plugins() }),
		]);

		expect(invalidatedNames(client)).toEqual(Object.keys(PLUGIN_QUERY_KEYS));
	});

	test("installed-plugin mutations touch only the status list and UI slots", async () => {
		const client = seededClient();
		await invalidateInstalledPluginQueries(client);

		expect(invalidatedNames(client)).toEqual(["adminPlugins", "list", "uiManifest"]);
	});

	test("catalog installs additionally touch the catalog", async () => {
		const client = seededClient();
		await invalidateCatalogPluginQueries(client);

		expect(invalidatedNames(client)).toEqual(["adminPlugins", "list", "uiManifest", "catalog"]);
	});
});
