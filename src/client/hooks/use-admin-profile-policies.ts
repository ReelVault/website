import type { CreateProfilePolicy, UpdateProfilePolicy } from "@reelvault/sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { adminKeys, profileKeys } from "../utils/query-keys";

/** Policies, the rule definitions the editor renders, templates and the catalog's ratings. */
export function useAdminProfilePolicies() {
	const queryClient = useQueryClient();

	const policiesQuery = useQuery({
		queryKey: adminKeys.profilePolicies(),
		queryFn: () => reelvault.admin.users.listProfilePolicies(),
		staleTime: 30_000,
	});
	// Rules change when a plugin with policy rules is enabled or disabled.
	const rulesQuery = useQuery({
		queryKey: adminKeys.profilePolicyRules(),
		queryFn: () => reelvault.admin.users.listProfilePolicyRules(),
		staleTime: 60_000,
	});
	const templatesQuery = useQuery({
		queryKey: adminKeys.profilePolicyTemplates(),
		queryFn: () => reelvault.admin.users.listProfilePolicyTemplates(),
		staleTime: Number.POSITIVE_INFINITY,
	});
	const ratingsQuery = useQuery({
		queryKey: adminKeys.contentRatings(),
		queryFn: () => reelvault.admin.users.getContentRatings(),
		staleTime: 300_000,
	});

	const refreshPolicies = () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: adminKeys.profilePolicies(), exact: true }),
			queryClient.invalidateQueries({ queryKey: profileKeys.policies() }),
		]);

	const createMutation = useMutation({
		mutationFn: (body: CreateProfilePolicy) => reelvault.admin.users.createProfilePolicy(body),
		onSuccess: async () => {
			await refreshPolicies();
			toast.success(m.admin_profile_policies_created());
		},
		onError: (error) => toastError(m.admin_profile_policies_failed_to_save(), error),
	});

	const updateMutation = useMutation({
		mutationFn: ({ id, body }: { id: string; body: UpdateProfilePolicy }) => reelvault.admin.users.updateProfilePolicy(id, body),
		onSuccess: async () => {
			await refreshPolicies();
			toast.success(m.admin_profile_policies_saved());
		},
		onError: (error) => toastError(m.admin_profile_policies_failed_to_save(), error),
	});

	const deleteMutation = useMutation({
		mutationFn: (id: string) => reelvault.admin.users.deleteProfilePolicy(id),
		onSuccess: async (result) => {
			await refreshPolicies();
			toast.success(m.admin_profile_policies_deleted({ count: result.releasedProfiles }));
		},
		onError: (error) => toastError(m.admin_profile_policies_failed_to_delete(), error),
	});

	return { policiesQuery, rulesQuery, templatesQuery, ratingsQuery, createMutation, updateMutation, deleteMutation };
}
