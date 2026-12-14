import type { CreateProfile, ProfilePreferences, UpdateProfile, UpdateProfilePreferences } from "@reelvault/sdk";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { parseHiddenPages } from "@/utils/hidden-pages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { profileListFields } from "../utils/fields";
import {
	authKeys,
	discoveryKeys,
	downloadKeys,
	episodeKeys,
	meKeys,
	metadataKeys,
	notificationKeys,
	playbackSessionKeys,
	playlistKeys,
	profileKeys,
	searchKeys,
	titleHistoryKeys,
	viewerKeys,
	watchedHistoryKeys,
	watchlistKeys,
} from "../utils/query-keys";
import { useCurrentUser } from "./use-current-profile";
import { resetWatchlistBatch } from "./use-watchlist";

/**
 * Profile-scoped caches are keyed by profile-agnostic roots, so a profile
 * switch would otherwise serve the previous profile's data (continue-watching,
 * history, watchlist, notifications, downloads, discover, metadata user state).
 * Drop those roots; mounted queries refetch immediately with the new
 * `current_profile_id` cookie. The `me` root also covers the playback
 * slice under it; the playback-session root is reset separately below. `resetWatchlistBatch`
 * also clears the shared metadata-state batch the card hooks queue into.
 */
function resetProfileScopedQueries(queryClient: QueryClient): void {
	resetWatchlistBatch();
	for (const key of [
		meKeys.all,
		viewerKeys.all,
		watchlistKeys.all,
		notificationKeys.all,
		watchedHistoryKeys.all,
		downloadKeys.all,
		discoveryKeys.all,
		playbackSessionKeys.all,
		playlistKeys.all,
		titleHistoryKeys.all,
		searchKeys.all,
		// `episodes` mixes catalog rows (bySeason/byMetadata/neighbors) with the
		// `/me` series progress and up-next lists, so the whole root goes — the
		// same trade the `metadata` root below already makes for userState.
		episodeKeys.all,
		// `metadata` carries profile-scoped state: the details hero `state`
		// (watchlist/rating/progress) and library queries with watched/rating filters.
		metadataKeys.all,
	]) {
		queryClient.removeQueries({ queryKey: key });
	}
}

export const profilesQueryOptions = () => ({
	queryKey: profileKeys.all,
	queryFn: async () => {
		const { data } = await reelvault.profiles.list({ fields: profileListFields });

		return data;
	},
	staleTime: 120_000,
});

const EMPTY_PROFILES: never[] = [];
const EMPTY_POLICIES: never[] = [];

export function useProfiles(enabled = true) {
	const query = useQuery({ ...profilesQueryOptions(), enabled });

	return {
		profiles: query.data ?? EMPTY_PROFILES,
		hasData: query.data !== undefined,
		isLoading: query.isLoading,
		error: query.error,
		refetch: query.refetch,
	};
}

/** Policies a profile can be given; the server decides who may assign one. */
export function useProfilePolicies(enabled = true) {
	const query = useQuery({
		queryKey: profileKeys.policies(),
		queryFn: () => reelvault.profiles.listPolicies(),
		staleTime: 60_000,
		enabled,
	});

	return {
		policies: query.data ?? EMPTY_POLICIES,
		hasData: query.data !== undefined,
		isLoading: query.isLoading,
		isError: query.isError,
		error: query.error,
		refetch: query.refetch,
	};
}

export function useSwitchProfile() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ profileId, pin }: { profileId: string; pin?: string }) => reelvault.profiles.switch({ profileId, pin }),
		onSuccess: async () => {
			resetProfileScopedQueries(queryClient);
			await Promise.all([
				queryClient.refetchQueries({ queryKey: authKeys.me() }),
				queryClient.invalidateQueries({ queryKey: viewerKeys.all }),
			]);
		},
	});
}

const invalidateProfiles = (queryClient: ReturnType<typeof useQueryClient>) =>
	Promise.all([
		queryClient.invalidateQueries({ queryKey: authKeys.me() }),
		queryClient.invalidateQueries({ queryKey: viewerKeys.all }),
		queryClient.invalidateQueries({ queryKey: profileKeys.all }),
	]);

export function useCreateProfile() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: CreateProfile) => reelvault.profiles.create(data),
		onSuccess: async () => {
			await invalidateProfiles(queryClient);
			toast.success(m.toast_profile_created());
		},
		onError: (error) => toastError(m.auth_failed_to_create_profile(), error),
	});
}

/** Whether the profile has a PIN. The PIN itself is never fetched; the status is refreshed after a PIN change. */
export function useProfilePinStatus(profileId: string) {
	return useQuery({
		queryKey: profileKeys.pinStatus(profileId),
		queryFn: async () => {
			const { hasPin } = await reelvault.profiles.get(profileId, { fields: "hasPin" });

			return { hasPin };
		},
		staleTime: 30_000,
	});
}

export function useUpdateProfile() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ id, data }: { id: string; data: UpdateProfile }) => reelvault.profiles.update(id, data),
		onSuccess: async () => {
			await invalidateProfiles(queryClient);
			toast.success(m.toast_profile_updated());
		},
		onError: (error) => toastError(m.toast_profile_save_failed(), error),
	});
}

export function useUploadProfileAvatar() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ profileId, file }: { profileId: string; file: File }) => reelvault.profiles.uploadAvatar(profileId, file),
		onSuccess: async (result) => {
			await invalidateProfiles(queryClient);
			toast.success(m.toast_profile_photo_updated());

			return result.avatarUrl;
		},
		onError: (error) => toastError(m.toast_profile_photo_upload_failed(), error, m.toast_avatar_check_file()),
	});
}

export function useDeleteProfile() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (profileId: string) => reelvault.profiles.delete(profileId),
		onSuccess: async (_, profileId) => {
			queryClient.removeQueries({ queryKey: profileKeys.preferences(profileId) });
			await invalidateProfiles(queryClient);
			toast.success(m.toast_profile_deleted());
		},
		onError: (error) => toastError(m.toast_profile_delete_retry(), error),
	});
}

const preferencesQueryKey = (profileId: string | undefined) => profileKeys.preferences(profileId ?? "none");

/** The fields of one patch, read from a full preferences object. */
function ownPatchFields(source: ProfilePreferences, data: UpdateProfilePreferences): Partial<ProfilePreferences> {
	return Object.fromEntries(Object.entries(source).filter(([key]) => Object.hasOwn(data, key)));
}

export function useProfilePreferences(profileId: string | undefined) {
	const queryClient = useQueryClient();
	const query = useQuery({
		queryKey: preferencesQueryKey(profileId),
		enabled: Boolean(profileId),
		queryFn: () => reelvault.profiles.getPreferences(profileId ?? ""),
		staleTime: 120_000,
	});
	const updateMutation = useMutation({
		mutationFn: (data: UpdateProfilePreferences) => reelvault.profiles.updatePreferences(profileId ?? "", data),
		// Controls save immediately, so the cache adopts the patch optimistically:
		// every mounted reader (theme, hidden pages, this form) follows at once,
		// and a failed save restores this patch's fields from the snapshot taken here.
		onMutate: async (data) => {
			const key = preferencesQueryKey(profileId);
			await queryClient.cancelQueries({ queryKey: key });
			const previous = queryClient.getQueryData<ProfilePreferences>(key);
			if (previous) queryClient.setQueryData(key, { ...previous, ...data });

			return { key, previous };
		},
		// The echo carries the whole preferences object, but a later tap may
		// already sit optimistically on fields this save did not touch: merge
		// only this save's fields from the echo so a slow success never undoes
		// a newer change that is still in flight.
		onSuccess: (preferences, data, context) => {
			const current = queryClient.getQueryData<ProfilePreferences>(context.key);
			queryClient.setQueryData(context.key, current ? { ...current, ...ownPatchFields(preferences, data) } : preferences);
			toast.success(m.toast_preferences_saved());
		},
		// Roll back only this save's fields: restoring the whole snapshot would
		// erase a later patch still in flight, and when both saves fail the
		// second rollback would resurrect the first save's optimistic values.
		onError: (error, data, context) => {
			if (context?.previous) {
				const current = queryClient.getQueryData<ProfilePreferences>(context.key);
				queryClient.setQueryData(context.key, current ? { ...current, ...ownPatchFields(context.previous, data) } : context.previous);
			}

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
		mutationFn: (sourceProfileId: string) => reelvault.profiles.copyPreferences(profileId ?? "", sourceProfileId),
		onSuccess: (preferences) => {
			queryClient.setQueryData(preferencesQueryKey(profileId), preferences);
			toast.success(m.toast_profile_preferences_copied());
		},
		onError: (error) => toastError(m.toast_profile_preferences_copy_failed(), error),
	});
}

export function useResetProfilePreferences(profileId: string | undefined) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () => reelvault.profiles.resetPreferences(profileId ?? ""),
		onSuccess: (preferences) => {
			queryClient.setQueryData(preferencesQueryKey(profileId), preferences);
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
