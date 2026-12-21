import type { ProfilePreferences, UpdateProfilePreferences } from "@reelvault/sdk";
import { MutationObserver, type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { hasOwn } from "@/utils/compat";
import { parseHiddenPages } from "@/utils/hidden-pages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { profileKeys } from "../utils/query-keys";
import { useCurrentUser } from "./use-current-profile";

const preferencesQueryKey = (profileId: string | undefined) => profileKeys.preferences(profileId ?? "none");

/**
 * Scope id shared by every write to one profile's preferences — immediate
 * saves, copy and reset, across hook instances too. TanStack Query runs
 * mutations sharing a scope one after another in call order, so a slow
 * response can never land after — and undo — a newer change, whether the
 * two touch the same field or one replaces the whole object. The admin
 * preferences editor (`use-admin-user-profiles`) scopes its writes to the
 * same id for the same profile.
 */
export function preferencesWriteScopeId(profileId: string | undefined): string {
	return `prefs:${profileId ?? "none"}`;
}

/** The fields of one patch, read from a full preferences object. */
function ownPatchFields(source: ProfilePreferences, data: UpdateProfilePreferences): Partial<ProfilePreferences> {
	return Object.fromEntries(Object.entries(source).filter(([key]) => hasOwn(data, key)));
}

/**
 * One scoped preferences patch: optimistic apply, whole-object echo merged
 * back per patch field, and a per-field rollback on failure. The snapshot,
 * optimistic write, echo merge and rollback run inside `mutationFn` rather
 * than `onMutate`/`onError`: a scoped mutation's `onMutate` fires as soon as
 * it is triggered, before its turn in the scope queue, so a snapshot taken
 * there would capture an earlier save's still-unconfirmed optimistic values
 * (and an echo merge would overwrite a later save's optimistic patch) — a
 * failure would then roll back to values that never reached the server.
 * Inside `mutationFn` the scope guarantees this runs only after every
 * earlier write settled, so the snapshot is the last settled state and the
 * per-field rollback is exact. `retry: false` keeps that single-attempt
 * snapshot valid (the SDK client already retries transient failures).
 * Shared by the settings hook mutation and by writers outside `useMutation`
 * (the player's subtitle-style saves), so every write to a profile's
 * preferences settles in call order however it was issued.
 */
function profilePreferencesPatchMutationOptions(queryClient: QueryClient, profileId: string | undefined) {
	const key = preferencesQueryKey(profileId);

	return {
		scope: { id: preferencesWriteScopeId(profileId) },
		retry: false,
		mutationFn: async (data: UpdateProfilePreferences): Promise<ProfilePreferences> => {
			await queryClient.cancelQueries({ queryKey: key });
			const previous = queryClient.getQueryData<ProfilePreferences>(key);
			if (previous) queryClient.setQueryData(key, { ...previous, ...data });

			try {
				const preferences = await reelvault.profiles.updatePreferences(profileId ?? "", data);
				const current = queryClient.getQueryData<ProfilePreferences>(key);
				queryClient.setQueryData(key, current ? { ...current, ...ownPatchFields(preferences, data) } : preferences);

				return preferences;
			} catch (error) {
				if (previous) {
					const current = queryClient.getQueryData<ProfilePreferences>(key);
					queryClient.setQueryData(key, current ? { ...current, ...ownPatchFields(previous, data) } : previous);
				}

				throw error;
			}
		},
	};
}

/**
 * The same scoped patch for writers outside `useMutation` (the player's
 * subtitle-style saves): a one-shot `MutationObserver` puts the write in the
 * same per-profile scope queue, without the saved-toast the settings hook
 * adds on success — the caller handles its own error toast. The observer is
 * reset once settled so its mutation can be garbage-collected instead of
 * pinning this observer for the cache's lifetime.
 */
export function writeProfilePreferencesPatch(
	queryClient: QueryClient,
	profileId: string | undefined,
	data: UpdateProfilePreferences,
): Promise<ProfilePreferences> {
	const observer = new MutationObserver(queryClient, profilePreferencesPatchMutationOptions(queryClient, profileId));

	return observer.mutate(data).finally(() => {
		observer.reset();
	});
}

export function useProfilePreferences(profileId: string | undefined) {
	const queryClient = useQueryClient();
	const query = useQuery({
		queryKey: preferencesQueryKey(profileId),
		enabled: Boolean(profileId),
		queryFn: () => reelvault.profiles.getPreferences(profileId ?? ""),
		staleTime: 120_000,
	});
	// Controls save immediately, so the cache adopts each patch optimistically
	// at its turn in the per-profile scope queue and a failed save restores
	// this patch's fields from the snapshot taken at that turn (see
	// `profilePreferencesPatchMutationOptions`). Two rapid taps on the same
	// field (or a reset/copy racing a save) settle in call order: the merge
	// keeps only this save's fields from the whole-object echo.
	const updateMutation = useMutation({
		...profilePreferencesPatchMutationOptions(queryClient, profileId),
		onSuccess: () => {
			toast.success(m.toast_preferences_saved());
		},
		onError: (error) => {
			toastError(m.toast_preferences_save_failed(), error);
		},
	});

	return {
		preferences: query.data,
		isLoading: query.isLoading,
		error: query.error,
		refetch: query.refetch,
		updatePreferences: updateMutation.mutateAsync,
		isSaving: updateMutation.isPending,
	};
}

/** Replaces this profile's settings with another profile's; the settings view adopts the copied values. */
export function useCopyProfilePreferences(profileId: string | undefined) {
	const queryClient = useQueryClient();

	return useMutation({
		// Scoped with the immediate saves: the whole-object write lands in call
		// order, so a save still in flight cannot resurrect copied-over values.
		scope: { id: preferencesWriteScopeId(profileId) },
		mutationFn: async (sourceProfileId: string) => {
			const preferences = await reelvault.profiles.copyPreferences(profileId ?? "", sourceProfileId);
			queryClient.setQueryData(preferencesQueryKey(profileId), preferences);

			return preferences;
		},
		onSuccess: () => {
			toast.success(m.toast_profile_preferences_copied());
		},
		onError: (error) => toastError(m.toast_profile_preferences_copy_failed(), error),
	});
}

export function useResetProfilePreferences(profileId: string | undefined) {
	const queryClient = useQueryClient();

	return useMutation({
		// Scoped with the immediate saves (see `useCopyProfilePreferences`).
		scope: { id: preferencesWriteScopeId(profileId) },
		mutationFn: async () => {
			const preferences = await reelvault.profiles.resetPreferences(profileId ?? "");
			queryClient.setQueryData(preferencesQueryKey(profileId), preferences);

			return preferences;
		},
		onSuccess: () => {
			toast.success(m.toast_profile_settings_restored());
		},
		onError: (error) => toastError(m.toast_profile_restore_failed(), error),
	});
}

/** Optional menu pages the active profile hides (none until its preferences load). */
export function useHiddenPages(): ReadonlySet<string> {
	const { profile } = useCurrentUser();
	const hidden = useProfilePreferences(profile?.id).preferences?.hiddenPages ?? "";

	return parseHiddenPages(hidden);
}

/** Whether the active profile hides the rating badge on poster cards (shown until its preferences load). */
export function useHideRatingOverlay(): boolean {
	const { profile } = useCurrentUser();

	return useProfilePreferences(profile?.id).preferences?.hideRatingOverlay ?? false;
}
