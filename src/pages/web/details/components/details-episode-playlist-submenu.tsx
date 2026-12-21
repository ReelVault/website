import { MAX_PLAYLIST_ITEMS } from "@reelvault/sdk/common/playlists.constants";
import { ListPlus } from "lucide-react";

import { useAddPlaylistItem, usePlaylists } from "@/client/hooks/use-playlists";
import { ContextMenuItem, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger } from "@/components/ui/context-menu";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

/** Adds one episode to a playlist. New playlists are created on the Playlists page, which a context menu cannot host a dialog for. */
export function DetailsEpisodePlaylistSubmenu({ episodeId }: { episodeId: string }) {
	const addItem = useAddPlaylistItem();

	return (
		<ContextMenuSub>
			<ContextMenuSubTrigger className="cursor-pointer">
				<ListPlus className="text-primary size-4" aria-hidden="true" />
				<span>{m.web_playlists_add_to()}</span>
			</ContextMenuSubTrigger>
			<ContextMenuSubContent className="w-64">
				<EpisodePlaylistOptions
					isAdding={addItem.isPending}
					onAdd={(playlist) =>
						addItem.mutate({
							playlistId: playlist.id,
							playlistName: playlist.name ?? m.components_navbar_watchlist_link(),
							metadataId: episodeId,
						})
					}
				/>
			</ContextMenuSubContent>
		</ContextMenuSub>
	);
}

/** Rendered only while the submenu is open, so the playlist list is fetched on demand. */
function EpisodePlaylistOptions({
	isAdding,
	onAdd,
}: {
	isAdding: boolean;
	onAdd: (playlist: { id: string; name: string | null; kind: string }) => void;
}) {
	const { playlists, isPending, isError, hasData, refetch } = usePlaylists();

	if (isPending) return <ContextMenuItem disabled>{m.components_states_loading()}</ContextMenuItem>;

	if (isError && !hasData) {
		return (
			<>
				<ContextMenuItem disabled>{m.web_playlists_fetch_failed()}</ContextMenuItem>
				<ContextMenuItem onClick={() => detach(refetch())} className="cursor-pointer">
					{m.common_try_again()}
				</ContextMenuItem>
			</>
		);
	}

	if (playlists.length === 0) return <ContextMenuItem disabled>{m.web_playlists_add_none()}</ContextMenuItem>;

	return playlists.map((playlist) => {
		const isFull = playlist.kind !== "watchlist" && playlist.itemCount >= MAX_PLAYLIST_ITEMS;

		return (
			<ContextMenuItem key={playlist.id} disabled={isFull || isAdding} onClick={() => onAdd(playlist)} className="cursor-pointer">
				<span className="min-w-0 flex-1 truncate">{playlist.name ?? m.components_navbar_watchlist_link()}</span>
				<span className="text-muted-foreground shrink-0 text-xs">
					{isFull ? m.web_playlists_full() : m.common_items_count({ count: playlist.itemCount })}
				</span>
			</ContextMenuItem>
		);
	});
}
