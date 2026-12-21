import type { PluginOperationStatsView, ResetPluginOperationBody } from "@reelvault/sdk/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { adminKeys } from "../utils/query-keys";

/** One plugin's in-memory operation counters and the server-owned reset decision. */
export function useAdminPluginOperations(pluginId: string) {
	const queryClient = useQueryClient();

	const statsQuery = useQuery<PluginOperationStatsView>({
		queryKey: adminKeys.pluginOperations(pluginId),
		queryFn: async () => await reelvault.admin.plugins.getOperationStats(pluginId),
		enabled: Boolean(pluginId),
		staleTime: 30_000,
	});

	const resetMutation = useMutation({
		mutationFn: async (body: ResetPluginOperationBody = {}) => await reelvault.admin.plugins.resetOperationCircuits(pluginId, body),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.pluginOperations(pluginId) });
			toast.success(m.toast_admin_plugins_operations_reset());
		},
		onError: (error) => {
			toastError(m.toast_admin_plugins_operations_reset_failed(), error, m.toast_plugins_unexpected_error());
		},
	});

	return {
		statsQuery,
		view: statsQuery.data,
		reset: resetMutation.mutateAsync,
		isResetting: resetMutation.isPending,
	};
}
