import type { Playlist } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { ListVideo, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { useDeletePlaylist } from "@/client/hooks/use-playlists";
import { ConfirmAction } from "@/components/confirm-action";
import { PlaylistNameDialog } from "@/components/playlist-name-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { m } from "@/paraglide/messages";

export function PlaylistListCard({ playlist }: { playlist: Playlist }) {
	const [renameOpen, setRenameOpen] = useState(false);
	const deletePlaylist = useDeletePlaylist();
	const displayName = playlist.name ?? m.components_navbar_watchlist_link();
	const isDefaultList = playlist.kind === "watchlist";

	return (
		<article className="min-w-0">
			<Card variant="interactive" className="flex h-full flex-col">
				<CardContent className="flex flex-1 flex-col gap-5">
					<Link
						to="/playlists/$id"
						params={{ id: playlist.id }}
						preloadDelay={250}
						aria-label={m.web_playlists_open_aria({ name: displayName })}
						className="flex min-w-0 flex-1 flex-col gap-2 rounded-md"
					>
						<span className="text-foreground line-clamp-2 text-lg font-semibold tracking-tight break-words">{displayName}</span>
						<span className="text-muted-foreground flex items-center gap-1.5 text-sm font-medium">
							<ListVideo className="text-primary size-3.5" aria-hidden="true" />
							{m.common_items_count({ count: playlist.itemCount })}
						</span>
					</Link>

					{!isDefaultList && (
						<div className="flex items-center justify-end gap-1">
							<Button type="button" variant="ghost" size="sm" onClick={() => setRenameOpen(true)}>
								<Pencil aria-hidden="true" />
								{m.web_playlists_rename()}
							</Button>
							<ConfirmAction
								title={m.web_playlists_delete_title({ name: displayName })}
								description={m.web_playlists_delete_description()}
								confirmLabel={m.common_delete()}
								onConfirm={() => deletePlaylist.mutateAsync(playlist.id)}
								trigger={
									<Button type="button" variant="destructive-ghost" size="sm">
										<Trash2 aria-hidden="true" />
										{m.common_delete()}
									</Button>
								}
							/>
						</div>
					)}
				</CardContent>
			</Card>
			<PlaylistNameDialog open={renameOpen} onOpenChange={setRenameOpen} playlist={playlist} />
		</article>
	);
}
