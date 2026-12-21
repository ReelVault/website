import { MAX_PLAYLIST_ITEMS } from "@reelvault/sdk/common/playlists.constants";
import { ListPlus } from "lucide-react";

import { useAddPlaylistItem, usePlaylists } from "@/client/hooks/use-playlists";
import { DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger } from "@/components/ui/dropdown-menu";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

/** Adds a title to a playlist from the poster dropdown. New playlists are created on the Playlists page. */
export function MetadataCardPlaylistDropdownSubmenu({ metadataId }: { metadataId: string }) {
	const addItem = useAddPlaylistItem();

	return (
		<DropdownMenuSub>
			<DropdownMenuSubTrigger>
				<ListPlus className="text-primary size-4" aria-hidden="true" />
				<span>{m.web_playlists_add_to()}</span>
			</DropdownMenuSubTrigger>
			<DropdownMenuSubContent className="w-64">
				<PlaylistOptions
					isAdding={addItem.isPending}
					onAdd={(playlist) =>
						addItem.mutate({ playlistId: playlist.id, playlistName: playlist.name ?? m.components_navbar_watchlist_link(), metadataId })
					}
				/>
			</DropdownMenuSubContent>
		</DropdownMenuSub>
	);
}

/** Rendered only while the submenu is open, so the playlist list is fetched on demand. */
function PlaylistOptions({
	isAdding,
	onAdd,
}: {
	isAdding: boolean;
	onAdd: (playlist: { id: string; name: string | null; kind: string }) => void;
}) {
	const { playlists, isPending, isError, hasData, refetch } = usePlaylists();

	if (isPending) return <DropdownMenuItem disabled>{m.components_states_loading()}</DropdownMenuItem>;

	if (isError && !hasData) {
		return (
			<>
				<DropdownMenuItem disabled>{m.web_playlists_fetch_failed()}</DropdownMenuItem>
				<DropdownMenuItem onClick={() => detach(refetch())}>{m.common_try_again()}</DropdownMenuItem>
			</>
		);
	}

	if (playlists.length === 0) return <DropdownMenuItem disabled>{m.web_playlists_add_none()}</DropdownMenuItem>;

	return playlists.map((playlist) => {
		const isFull = playlist.kind !== "watchlist" && playlist.itemCount >= MAX_PLAYLIST_ITEMS;

		return (
			<DropdownMenuItem key={playlist.id} disabled={isFull || isAdding} onClick={() => onAdd(playlist)}>
				<span className="min-w-0 flex-1 truncate">{playlist.name ?? m.components_navbar_watchlist_link()}</span>
				<span className="text-muted-foreground shrink-0 text-xs">
					{isFull ? m.web_playlists_full() : m.common_items_count({ count: playlist.itemCount })}
				</span>
			</DropdownMenuItem>
		);
	});
}
