import type { CreateProfile, ProfilePreferences, UpdateProfile, UpdateProfilePreferences } from "@reelvault/sdk";
import { MutationObserver, type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { hasOwn } from "@/utils/compat";
import { parseHiddenPages } from "@/utils/hidden-pages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { profileListFields } from "../utils/fields";
import {
	authKeys,
	companyKeys,
	discoveryKeys,
	downloadKeys,
	episodeKeys,
	genreKeys,
	keywordKeys,
	mediaKeys,
	meKeys,
	metadataKeys,
	notificationKeys,
	playbackSessionKeys,
	playlistKeys,
	pluginKeys,
	profileKeys,
	searchKeys,
	seasonKeys,
	subtitleKeys,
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
 * history, watchlist, notifications, downloads, discover, metadata user state,
 * media files, subtitles and profile-resolved plugin data).
 * Drop those roots; mounted queries refetch immediately with the new
 * `current_profile_id` cookie. The `me` root also covers the playback,
 * ratings and subtitle-delay slices nested under it; the playback-session
 * root is reset separately below. `resetWatchlistBatch`
 * also clears the shared metadata-state batch the card hooks queue into.
 */
function resetProfileScopedQueries(queryClient: QueryClient): void {
	resetWatchlistBatch();
	for (const key of [
		meKeys.all,
		// Permissions/capabilities and navigation depend on the active profile; the
		// public server/setup/announcement slices survive a profile switch.
		viewerKeys.permissions(),
		viewerKeys.navigation(),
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
		// `seasons` with `include=progress` carries the active profile's per-season
		// watched counts (details picker dots); the plain rows are server-filtered
		// catalog rows, so the whole root goes like `metadata`/`episodes`.
		seasonKeys.all,
		// The genre/keyword/company title lists are `metadata.list` reads carrying
		// the same card `state` fragment, keyed under their taxonomy roots.
		genreKeys.all,
		keywordKeys.all,
		companyKeys.all,
		// Media-file lists and by-id reads are server-filtered by the active
		// profile's content policy, and the player keeps them for 60s; the
		// `media-files` root covers every player/list read (admin media files
		// live under the separate admin root and survive).
		mediaKeys.files(),
		// Subtitle lists are filtered by the same policy on the server.
		subtitleKeys.all,
		// Plugin route handlers receive the active profile in their request
		// context (schema sources, search and pre-roll entries are resolved
		// for it), so the whole plugins root goes; admin plugin config lives
		// under the admin root and survives.
		pluginKeys.all,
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
				queryClient.invalidateQueries({ queryKey: viewerKeys.permissions() }),
				queryClient.invalidateQueries({ queryKey: viewerKeys.navigation() }),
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
