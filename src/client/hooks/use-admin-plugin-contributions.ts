import type { PluginContributionsView } from "@reelvault/sdk";
import { useQuery } from "@tanstack/react-query";

import { reelvault } from "../client";
import { adminKeys } from "../utils/query-keys";

/** One plugin's declared and runtime contributions, plus the live use of its quotas. */
export function useAdminPluginContributions(pluginId: string) {
	const contributionsQuery = useQuery<PluginContributionsView>({
		queryKey: adminKeys.pluginContributions(pluginId),
		queryFn: async () => await reelvault.admin.plugins.getContributions(pluginId),
		enabled: Boolean(pluginId),
		staleTime: 30_000,
	});

	return { contributionsQuery, view: contributionsQuery.data };
}
