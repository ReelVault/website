import type { CreateProfile, UpdateProfile } from "@reelvault/sdk";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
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
