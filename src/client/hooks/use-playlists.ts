import { type PlaylistItemWithCard, ReelVaultError } from "@reelvault/sdk/client";
import { MAX_PLAYLIST_ITEMS } from "@reelvault/sdk/common";
import { type QueryClient, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { metadataCardFields } from "../utils/fields";
import { playlistKeys } from "../utils/query-keys";

export const playlistsQueryOptions = queryOptions({
	queryKey: playlistKeys.list(),
	// The server caps a profile at 100 playlists, so the default page holds all of them.
	queryFn: () => reelvault.playlists.list(),
	staleTime: 1000 * 60 * 5,
});

export function usePlaylists() {
	const query = useQuery(playlistsQueryOptions);

	return { ...query, playlists: query.data?.data ?? [], hasData: query.data !== undefined };
}

export const playlistQueryOptions = (playlistId: string) =>
	queryOptions({
		queryKey: playlistKeys.detail(playlistId),
		queryFn: () => reelvault.playlists.get(playlistId),
		enabled: Boolean(playlistId),
		staleTime: 1000 * 60 * 5,
	});

/** One playlist by id (name + item count) — the detail page header reads this instead of filtering the whole list. */
export function usePlaylist(playlistId: string) {
	return useQuery(playlistQueryOptions(playlistId));
}

export function playlistItemsQueryOptions(playlistId: string) {
	return queryOptions({
		queryKey: playlistKeys.items(playlistId),
		// Reordering names every visible item, so the detail page reads the whole list, with each title's card, in one request.
		queryFn: () =>
			reelvault.playlists.listItems(playlistId, {
				limit: MAX_PLAYLIST_ITEMS,
				include: ["metadata", "state"],
				fields: metadataCardFields,
			}),
		enabled: Boolean(playlistId),
		staleTime: 1000 * 60,
	});
}

export function usePlaylistItems(playlistId: string) {
	return useQuery(playlistItemsQueryOptions(playlistId));
}

/** A playlist item with the poster card its page asked for. */
export type PlaylistCardItem = PlaylistItemWithCard<typeof metadataCardFields>;

/** One title's poster card as a playlist item carries it. */
export type PlaylistCard = NonNullable<PlaylistCardItem["metadata"]>;

export function useCreatePlaylist() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (name: string) => reelvault.playlists.create({ name }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: playlistKeys.list() });
			toast.success(m.toast_playlist_created());
		},
		onError: (error) => toastError(m.toast_playlist_create_failed(), error),
	});
}

export function useRenamePlaylist() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ playlistId, name }: { playlistId: string; name: string }) => reelvault.playlists.update(playlistId, { name }),
		onSuccess: async (_, { playlistId }) => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: playlistKeys.list() }),
				queryClient.invalidateQueries({ queryKey: playlistKeys.detail(playlistId) }),
			]);
			toast.success(m.toast_playlist_renamed());
		},
		onError: (error) => toastError(m.toast_playlist_rename_failed(), error),
	});
}

export function useDeletePlaylist() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (playlistId: string) => reelvault.playlists.delete(playlistId),
		onSuccess: async (_, playlistId) => {
			await queryClient.invalidateQueries({ queryKey: playlistKeys.list() });
			queryClient.removeQueries({ queryKey: playlistKeys.detail(playlistId) });
			queryClient.removeQueries({ queryKey: playlistKeys.items(playlistId) });
			toast.success(m.toast_playlist_deleted());
		},
		onError: (error) => toastError(m.toast_playlist_delete_failed(), error),
	});
}

/** The server answers 409 `playlists.item_duplicate` when the playlist already holds the title. */
function isDuplicateItemError(error: unknown): boolean {
	return error instanceof ReelVaultError && error.code === "playlists.item_duplicate";
}

export function useAddPlaylistItem() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ playlistId, metadataId }: { playlistId: string; metadataId: string; playlistName: string }) =>
			reelvault.playlists.addItem(playlistId, { metadataId }),
		onSuccess: async (_, { playlistId, playlistName }) => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: playlistKeys.list() }),
				queryClient.invalidateQueries({ queryKey: playlistKeys.detail(playlistId) }),
				queryClient.invalidateQueries({ queryKey: playlistKeys.items(playlistId) }),
			]);
			toast.success(m.toast_playlist_item_added({ name: playlistName }));
		},
		// The server's limit message reaches the toast through the error code (409 playlists.item_limit_reached).
		onError: (error) => {
			if (isDuplicateItemError(error)) {
				toast.info(m.toast_playlist_item_duplicate());

				return;
			}

			toastError(m.toast_playlist_item_add_failed(), error);
		},
	});
}

function invalidatePlaylistAfterItemChange(queryClient: QueryClient, playlistId: string) {
	return Promise.all([
		queryClient.invalidateQueries({ queryKey: playlistKeys.list() }),
		queryClient.invalidateQueries({ queryKey: playlistKeys.detail(playlistId) }),
		queryClient.invalidateQueries({ queryKey: playlistKeys.items(playlistId) }),
	]);
}

export function useRemovePlaylistItem() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ playlistId, itemId }: { playlistId: string; itemId: string }) => reelvault.playlists.deleteItem(playlistId, itemId),
		// Optimistic removal: the row leaves before the server answers; a failure
		// restores the snapshot. The items cache still holds the row before the
		// removal, so its title id is kept for the undo.
		onMutate: async ({ playlistId, itemId }) => {
			const queryKey = playlistItemsQueryOptions(playlistId).queryKey;
			await queryClient.cancelQueries({ queryKey });
			const previous = queryClient.getQueryData(queryKey);
			const metadataId = previous?.data.find((item) => item.id === itemId)?.metadataId;

			if (previous) {
				queryClient.setQueryData(queryKey, (current) =>
					current
						? {
								...current,
								data: current.data.filter((item) => item.id !== itemId),
								total: current.total === null ? current.total : current.total - 1,
							}
						: current,
				);
			}

			return { metadataId, previous };
		},
		onSuccess: async (_, { playlistId }, context) => {
			const { metadataId } = context;
			toast.success(m.toast_playlist_item_removed(), {
				duration: 8000,
				action: metadataId
					? {
							label: m.common_undo(),
							onClick: () => {
								detach(async () => {
									try {
										await reelvault.playlists.addItem(playlistId, { metadataId });
										await invalidatePlaylistAfterItemChange(queryClient, playlistId);
									} catch (error) {
										toastError(m.toast_playlist_item_add_failed(), error);
									}
								});
							},
						}
					: undefined,
			});
			await invalidatePlaylistAfterItemChange(queryClient, playlistId);
		},
		onError: (error, { playlistId }, context) => {
			if (context?.previous) {
				queryClient.setQueryData(playlistItemsQueryOptions(playlistId).queryKey, context.previous);
			}
			toastError(m.toast_playlist_item_remove_failed(), error);
		},
	});
}

export function useReorderPlaylistItems() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ playlistId, itemIds }: { playlistId: string; itemIds: string[] }) =>
			reelvault.playlists.reorder(playlistId, { itemIds }),
		onSuccess: () => {
			toast.success(m.toast_playlist_order_saved());
		},
		// Settled either way: a failed save refetches the saved order, which replaces the unsaved local one.
		onSettled: async (_, __, { playlistId }) => {
			await queryClient.invalidateQueries({ queryKey: playlistKeys.items(playlistId) });
		},
		onError: (error) => toastError(m.toast_playlist_order_save_failed(), error),
	});
}
