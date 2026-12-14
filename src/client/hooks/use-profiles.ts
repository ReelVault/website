import type { CreateProfile, ProfilePreferences, UpdateProfile, UpdateProfilePreferences } from "@reelvault/sdk";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { detach } from "@/lib/detach";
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

/** Tail promise (never rejects) of the last queued write per preferences key. */
const preferencesWriteQueues = new Map<string, Promise<void>>();

/**
 * Serializes every write to one profile's preferences — immediate saves,
 * copy and reset share the queue, across hook instances too. A write starts
 * only after the previous one settled (success or failure), so a slow
 * response can never land after — and undo — a newer change, whether the
 * two touch the same field or one replaces the whole object.
 */
export function enqueuePreferencesWrite<T>(profileId: string | undefined, write: () => Promise<T>): Promise<T> {
	const queueKey = JSON.stringify(preferencesQueryKey(profileId));
	const previous = preferencesWriteQueues.get(queueKey) ?? Promise.resolve();
	const run = (async () => {
		await previous;

		return write();
	})();
	const tail = (async () => {
		try {
			await run;
		} catch {
			// A failed write must not block the writes queued behind it.
		}
	})();
	preferencesWriteQueues.set(queueKey, tail);
	detach(
		(async () => {
			await tail;
			if (preferencesWriteQueues.get(queueKey) === tail) preferencesWriteQueues.delete(queueKey);
		})(),
	);

	return run;
}

/** The fields of one patch, read from a full preferences object. */
function ownPatchFields(source: ProfilePreferences, data: UpdateProfilePreferences): Partial<ProfilePreferences> {
	return Object.fromEntries(Object.entries(source).filter(([key]) => Object.hasOwn(data, key)));
}

/**
 * One queued preferences patch: optimistic apply, whole-object echo merged
 * back per patch field, and a per-field rollback on failure — all inside the
 * per-profile queue above. Shared by hook mutations and by writers outside
 * React Query mutations (the player's subtitle-style saves), so every write
 * to a profile's preferences settles in call order however it was issued.
 */
export function writeProfilePreferencesPatch(
	queryClient: QueryClient,
	profileId: string | undefined,
	data: UpdateProfilePreferences,
): Promise<ProfilePreferences> {
	return enqueuePreferencesWrite(profileId, async () => {
		const key = preferencesQueryKey(profileId);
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
	// and a failed save restores this patch's fields from the snapshot taken at
	// its turn. Snapshot, optimistic write, echo merge and rollback all run
	// inside the per-profile queue, so two rapid taps on the same field (or a
	// reset/copy racing a save) settle in call order: the merge keeps only this
	// save's fields from the whole-object echo, and a failure rolls back to the
	// state this save actually started from — never an optimistic snapshot of
	// an earlier failed save.
	const updateMutation = useMutation({
		mutationFn: (data: UpdateProfilePreferences) => writeProfilePreferencesPatch(queryClient, profileId, data),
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
		// Queued with the immediate saves: the whole-object write lands in call
		// order, so a save still in flight cannot resurrect copied-over values.
		mutationFn: (sourceProfileId: string) =>
			enqueuePreferencesWrite(profileId, async () => {
				const preferences = await reelvault.profiles.copyPreferences(profileId ?? "", sourceProfileId);
				queryClient.setQueryData(preferencesQueryKey(profileId), preferences);

				return preferences;
			}),
		onSuccess: () => {
			toast.success(m.toast_profile_preferences_copied());
		},
		onError: (error) => toastError(m.toast_profile_preferences_copy_failed(), error),
	});
}

export function useResetProfilePreferences(profileId: string | undefined) {
	const queryClient = useQueryClient();

	return useMutation({
		// Queued with the immediate saves (see `useCopyProfilePreferences`).
		mutationFn: () =>
			enqueuePreferencesWrite(profileId, async () => {
				const preferences = await reelvault.profiles.resetPreferences(profileId ?? "");
				queryClient.setQueryData(preferencesQueryKey(profileId), preferences);

				return preferences;
			}),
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
