import type { ApprovePluginGrantBody, PluginGrantView } from "@reelvault/sdk/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { adminKeys, pluginKeys } from "../utils/query-keys";

/** One plugin's consent view: what it declares, what is stored and what the server lets the admin do. */
export function useAdminPluginGrant(pluginId: string) {
	const queryClient = useQueryClient();

	const grantQuery = useQuery<PluginGrantView>({
		queryKey: adminKeys.pluginGrant(pluginId),
		queryFn: async () => await reelvault.admin.plugins.getGrant(pluginId),
		enabled: Boolean(pluginId),
		staleTime: 60_000,
	});

	// The installed detail page reads its plugin from the admin list, and plugin
	// contributions read the public status list. All three keys are independent.
	const invalidatePluginState = async () =>
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: adminKeys.pluginGrant(pluginId) }),
			queryClient.invalidateQueries({ queryKey: adminKeys.plugins() }),
			queryClient.invalidateQueries({ queryKey: pluginKeys.list() }),
		]);

	const approveMutation = useMutation({
		mutationFn: async (body: ApprovePluginGrantBody = {}) => await reelvault.admin.plugins.approveGrant(pluginId, body),
		onSuccess: async () => {
			await invalidatePluginState();
			toast.success(m.toast_admin_plugins_grant_approved());
		},
		onError: (error) => {
			toastError(m.toast_admin_plugins_grant_approve_failed(), error, m.toast_plugins_unexpected_error());
		},
	});

	const revokeMutation = useMutation({
		mutationFn: async () => await reelvault.admin.plugins.revokeGrant(pluginId),
		onSuccess: async () => {
			await invalidatePluginState();
			toast.success(m.toast_admin_plugins_grant_revoked());
		},
		onError: (error) => {
			toastError(m.toast_admin_plugins_grant_revoke_failed(), error, m.toast_plugins_unexpected_error());
		},
	});

	return {
		grantQuery,
		grant: grantQuery.data,
		approve: approveMutation.mutateAsync,
		revoke: revokeMutation.mutateAsync,
		isApproving: approveMutation.isPending,
		isRevoking: revokeMutation.isPending,
	};
}
