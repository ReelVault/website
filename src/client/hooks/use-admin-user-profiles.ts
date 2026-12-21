import type { AdminCreateUserProfile, AdminSetUserPassword, AdminUpdateUserProfile, UpdateProfilePreferences } from "@reelvault/sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { adminKeys, profileKeys } from "../utils/query-keys";
import { preferencesWriteScopeId } from "./use-profile-preferences";

export function useAdminUserProfiles(userId: string, options?: { enabled?: boolean }) {
	const queryClient = useQueryClient();
	const queryKey = profileKeys.adminUserProfiles(userId);
	const profilesQuery = useQuery({
		queryKey,
		enabled: (options?.enabled ?? true) && Boolean(userId),
		queryFn: () => reelvault.admin.users.listProfiles(userId),
		staleTime: 120_000,
	});
	// Every per-user read nests under userPrefix (profiles, detail, sessions,
	// full composite), so one prefix invalidation refreshes all of them — a
	// password change also revokes the user's sessions server-side.
	const invalidateAll = () => queryClient.invalidateQueries({ queryKey: adminKeys.userPrefix(userId) });

	const createMutation = useMutation({
		mutationFn: (body: AdminCreateUserProfile) => reelvault.admin.users.createProfile(userId, body),
		onSuccess: async () => {
			await invalidateAll();
			toast.success(m.toast_profile_created());
		},
		onError: (error) => toastError(m.auth_failed_to_create_profile(), error),
	});
	const updateMutation = useMutation({
		mutationFn: ({ profileId, body }: { profileId: string; body: AdminUpdateUserProfile }) =>
			reelvault.admin.users.updateProfile(userId, profileId, body),
		onSuccess: () => invalidateAll(),
		onError: (error) => toastError(m.toast_profile_update_failed(), error),
	});
	const passwordMutation = useMutation({
		mutationFn: (body: AdminSetUserPassword) => reelvault.admin.users.updatePassword(userId, body),
		onSuccess: async () => {
			await invalidateAll();
			toast.success(m.toast_password_changed());
		},
		onError: (error) => toastError(m.toast_password_change_failed(), error),
	});
	const deleteMutation = useMutation({
		mutationFn: (profileId: string) => reelvault.admin.users.deleteProfile(userId, profileId),
		onSuccess: async () => {
			await invalidateAll();
			toast.success(m.toast_profile_deleted());
		},
		onError: (error) => toastError(m.toast_profile_delete_failed(), error),
	});

	return {
		profiles: profilesQuery.data ?? [],
		hasData: profilesQuery.data !== undefined,
		isLoading: profilesQuery.isLoading,
		error: profilesQuery.error,
		refetch: profilesQuery.refetch,
		createProfile: createMutation.mutateAsync,
		isCreating: createMutation.isPending,
		updateProfile: (input: { profileId: string; body: AdminUpdateUserProfile }) => updateMutation.mutateAsync(input),
		setPassword: passwordMutation.mutateAsync,
		isSettingPassword: passwordMutation.isPending,
		deleteProfile: deleteMutation.mutateAsync,
		isSaving: updateMutation.isPending,
		isDeleting: deleteMutation.isPending,
	};
}

export function useAdminUserProfilePreferences(userId: string, profileId: string | undefined) {
	const queryClient = useQueryClient();
	const queryKey = profileKeys.adminUserProfilePreferences(userId, profileId ?? "none");
	const query = useQuery({
		queryKey,
		enabled: Boolean(userId && profileId),
		queryFn: () => reelvault.admin.users.getProfilePreferences(userId, profileId ?? ""),
		staleTime: 120_000,
	});
	// Save and reset share the per-profile mutation scope: each starts only
	// after the other settled, and the whole-object echo reaches the cache
	// inside the scope, so the later request always wins — never whichever
	// echo happens to arrive last.
	const updateMutation = useMutation({
		scope: { id: preferencesWriteScopeId(profileId) },
		mutationFn: async (body: UpdateProfilePreferences) => {
			const preferences = await reelvault.admin.users.updateProfilePreferences(userId, profileId ?? "", body);
			queryClient.setQueryData(queryKey, preferences);

			return preferences;
		},
		onSuccess: () => {
			toast.success(m.toast_preferences_saved());
		},
		onError: (error) => toastError(m.toast_preferences_save_failed(), error),
	});
	const resetMutation = useMutation({
		scope: { id: preferencesWriteScopeId(profileId) },
		mutationFn: async () => {
			const preferences = await reelvault.admin.users.resetProfilePreferences(userId, profileId ?? "");
			queryClient.setQueryData(queryKey, preferences);

			return preferences;
		},
		onSuccess: () => {
			toast.success(m.toast_profile_settings_restored());
		},
		onError: (error) => toastError(m.toast_preferences_save_failed(), error),
	});

	return {
		preferences: query.data,
		isLoading: query.isLoading,
		error: query.error,
		refetch: query.refetch,
		updatePreferences: updateMutation.mutateAsync,
		isSaving: updateMutation.isPending,
		resetPreferences: resetMutation.mutateAsync,
		isResetting: resetMutation.isPending,
	};
}
