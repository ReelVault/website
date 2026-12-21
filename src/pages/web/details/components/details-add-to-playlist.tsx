import type { Playlist } from "@reelvault/sdk";
import { MAX_PLAYLIST_ITEMS, MAX_PLAYLISTS_PER_PROFILE } from "@reelvault/sdk/common/playlists.constants";
import { ListPlus, Plus } from "lucide-react";
import { useState } from "react";

import { useAddPlaylistItem, usePlaylists } from "@/client/hooks/use-playlists";
import { PlaylistNameDialog } from "@/components/playlist-name-dialog";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

/** Adds a movie to one of the profile's playlists, or to a new playlist created from the same menu. */
export function DetailsAddToPlaylist({ metadataId }: { metadataId: string }) {
	const [createOpen, setCreateOpen] = useState(false);
	const addItem = useAddPlaylistItem();

	const addTo = (playlist: Pick<Playlist, "id" | "name">) => {
		addItem.mutate({ playlistId: playlist.id, playlistName: playlist.name ?? m.components_navbar_watchlist_link(), metadataId });
	};

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger render={<Button variant="outline" size="lg" />}>
					<ListPlus className="size-4" aria-hidden="true" />
					{m.web_playlists_add_to()}
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start" className="w-64">
					<DetailsAddToPlaylistOptions isAdding={addItem.isPending} onAdd={addTo} onCreate={() => setCreateOpen(true)} />
				</DropdownMenuContent>
			</DropdownMenu>
			<PlaylistNameDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={addTo} />
		</>
	);
}

/** Rendered only while the menu is open, so the playlist list is fetched on demand. */
function DetailsAddToPlaylistOptions({
	isAdding,
	onAdd,
	onCreate,
}: {
	isAdding: boolean;
	onAdd: (playlist: Playlist) => void;
	onCreate: () => void;
}) {
	const { playlists, isPending, isError, hasData, refetch } = usePlaylists();
	const atPlaylistLimit = playlists.length >= MAX_PLAYLISTS_PER_PROFILE;
	const playlistsFailed = isError && !hasData && !isPending;

	return (
		<>
			<DropdownMenuGroup>
				<DropdownMenuLabel>{m.web_playlists_heading()}</DropdownMenuLabel>
				{isPending && <DropdownMenuItem disabled>{m.components_states_loading()}</DropdownMenuItem>}
				{playlistsFailed && <DropdownMenuItem disabled>{m.web_playlists_fetch_failed()}</DropdownMenuItem>}
				{playlistsFailed && (
					<DropdownMenuItem onClick={() => detach(refetch())} className="cursor-pointer">
						{m.common_try_again()}
					</DropdownMenuItem>
				)}
				{!(isPending || playlistsFailed) && playlists.length === 0 && (
					<DropdownMenuItem disabled>{m.web_playlists_add_none()}</DropdownMenuItem>
				)}
				{playlists.map((playlist) => {
					const isFull = playlist.kind !== "watchlist" && playlist.itemCount >= MAX_PLAYLIST_ITEMS;

					return (
						<DropdownMenuItem key={playlist.id} disabled={isFull || isAdding} onClick={() => onAdd(playlist)} className="cursor-pointer">
							<span className="min-w-0 flex-1 truncate">{playlist.name ?? m.components_navbar_watchlist_link()}</span>
							<span className="text-muted-foreground shrink-0 text-xs">
								{isFull ? m.web_playlists_full() : m.common_items_count({ count: playlist.itemCount })}
							</span>
						</DropdownMenuItem>
					);
				})}
			</DropdownMenuGroup>
			<DropdownMenuSeparator />
			<DropdownMenuGroup>
				<DropdownMenuItem disabled={atPlaylistLimit} onClick={onCreate} className="cursor-pointer">
					<Plus className="text-primary size-4" aria-hidden="true" />
					<span>{m.web_playlists_new()}</span>
				</DropdownMenuItem>
			</DropdownMenuGroup>
		</>
	);
}
