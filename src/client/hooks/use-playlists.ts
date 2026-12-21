import { type PlaylistItemsWithCardsResponse, type PlaylistItemWithCard, ReelVaultError } from "@reelvault/sdk/client";
import { MAX_PLAYLIST_ITEMS } from "@reelvault/sdk/common/playlists.constants";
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

/**
 * One items request. Paging at `MAX_PLAYLIST_ITEMS` (500) is safe for every
 * list kind: it is the server cap for custom playlists, while the default
 * watchlist page bound is larger (5000) and may hold more than one such
 * page — the caller pages to the end either way.
 */
const PLAYLIST_ITEMS_PAGE_SIZE = MAX_PLAYLIST_ITEMS;

/**
 * Reads every page of a playlist's items and merges them in playlist order into the single-page envelope consumers
 * already read. Reordering names every visible item, so a truncated first page would send an incomplete order and
 * the server would refuse it (`playlists.reorder_mismatch`); the default list has no item cap, so only paging reads
 * it whole. The page count comes from the first response's `totalPages`, so the loop is bounded; a failed later
 * page rejects the whole read instead of presenting a partial list as complete.
 */
async function fetchAllPlaylistItemPages(playlistId: string): Promise<PlaylistItemsWithCardsResponse<typeof metadataCardFields>> {
	const fetchPage = (page: number) =>
		reelvault.playlists.listItems(playlistId, {
			page,
			limit: PLAYLIST_ITEMS_PAGE_SIZE,
			include: ["metadata", "state"],
			fields: metadataCardFields,
		});

	const first = await fetchPage(1);
	if (first.totalPages <= 1) return first;

	const rest = await Promise.all(Array.from({ length: first.totalPages - 1 }, (_, index) => fetchPage(index + 2)));

	// An item added or removed while paging can shift an offset page onto a row already read; the first occurrence
	// keeps the playlist order and the one-id-once invariant a reorder depends on.
	const seen = new Set<string>();
	const data: PlaylistItemsWithCardsResponse<typeof metadataCardFields>["data"] = [];
	for (const page of [first, ...rest]) {
		for (const item of page.data) {
			if (seen.has(item.id)) continue;
			seen.add(item.id);
			data.push(item);
		}
	}

	if (first.total !== null && data.length !== first.total) {
		throw new Error("Playlist items changed while paging");
	}

	return { ...first, data, page: 1, limit: data.length, totalPages: data.length > 0 ? 1 : 0, hasMore: false };
}

export function playlistItemsQueryOptions(playlistId: string) {
	return queryOptions({
		queryKey: playlistKeys.items(playlistId),
		queryFn: () => fetchAllPlaylistItemPages(playlistId),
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
