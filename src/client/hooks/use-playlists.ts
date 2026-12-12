import { ReelVaultError } from "@reelvault/sdk/client";
import { MAX_PLAYLIST_ITEMS } from "@reelvault/sdk/common";
import { type QueryClient, queryOptions, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { metadataCardFields } from "../utils/fields";
import { metadataKeys, playlistKeys } from "../utils/query-keys";
import { seedMetadataStates } from "./metadata-state";

/** A card request names this many titles at most, which keeps the comma-separated id list short in the URL. */
const CARD_CHUNK_SIZE = 100;

export const playlistsQueryOptions = queryOptions({
	queryKey: playlistKeys.list(),
	// The server caps a profile at 100 playlists, so the default page holds all of them.
	queryFn: () => reelvault.playlists.list(),
	staleTime: 1000 * 60 * 5,
});

export function usePlaylists() {
	const query = useQuery(playlistsQueryOptions);

	return { ...query, playlists: query.data?.data ?? [] };
}

export function playlistItemsQueryOptions(playlistId: string) {
	return queryOptions({
		queryKey: playlistKeys.items(playlistId),
		// Reordering names every visible item, so the detail page reads the whole list in one request.
		queryFn: () => reelvault.playlists.listItems(playlistId, { limit: MAX_PLAYLIST_ITEMS }),
		enabled: Boolean(playlistId),
		staleTime: 1000 * 60,
	});
}

export function usePlaylistItems(playlistId: string) {
	return useQuery(playlistItemsQueryOptions(playlistId));
}

function chunkIds(ids: readonly string[], size: number): string[][] {
	const chunks: string[][] = [];
	for (let index = 0; index < ids.length; index += size) chunks.push(ids.slice(index, index + size));

	return chunks;
}

/** Poster-card data for a playlist's titles, keyed by id. Playlist items carry only the title id. */
export function usePlaylistCards(metadataIds: readonly string[]) {
	const results = useQueries({
		queries: chunkIds(metadataIds, CARD_CHUNK_SIZE).map((ids) => ({
			queryKey: metadataKeys.cards(ids),
			queryFn: async ({ client }: { client: QueryClient }) => {
				const page = await reelvault.metadata.getAll({
					metadataIds: ids.join(","),
					fields: metadataCardFields,
					include: "state",
					limit: ids.length,
				});
				seedMetadataStates(client, page.data);

				return page;
			},
			staleTime: 300_000,
		})),
	});
	const cards = new Map(results.flatMap((result) => result.data?.data ?? []).map((card) => [card.id, card] as const));

	return {
		cards,
		isPending: results.some((result) => result.isPending),
		isError: results.some((result) => result.isError),
	};
}

/** One title's poster card as `usePlaylistCards` returns it. */
export type PlaylistCard = ReturnType<typeof usePlaylistCards>["cards"] extends Map<string, infer Card> ? Card : never;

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
		mutationFn: ({ playlistId, name }: { playlistId: string; name: string }) => reelvault.playlists.rename(playlistId, { name }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: playlistKeys.list() });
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
		queryClient.invalidateQueries({ queryKey: playlistKeys.items(playlistId) }),
	]);
}

export function useRemovePlaylistItem() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ playlistId, itemId }: { playlistId: string; itemId: string }) => reelvault.playlists.removeItem(playlistId, itemId),
		// The items cache still holds the row before the removal, so its title id is kept for the undo.
		onMutate: ({ playlistId, itemId }) => {
			const cached = queryClient.getQueryData(playlistItemsQueryOptions(playlistId).queryKey);

			return { metadataId: cached?.data.find((item) => item.id === itemId)?.metadataId };
		},
		onSuccess: async (_, { playlistId }, context) => {
			await invalidatePlaylistAfterItemChange(queryClient, playlistId);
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
		},
		onError: (error) => toastError(m.toast_playlist_item_remove_failed(), error),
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
