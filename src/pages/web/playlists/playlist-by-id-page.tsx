import { move } from "@dnd-kit/helpers";
import { DragDropProvider, type DragEndEvent } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import type { Playlist } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { GripVertical, ListMusic, Pencil, Trash2, X } from "lucide-react";
import { useState } from "react";

import {
	type PlaylistCard,
	type PlaylistCardItem,
	useDeletePlaylist,
	usePlaylist,
	usePlaylistItems,
	useRemovePlaylistItem,
	useReorderPlaylistItems,
} from "@/client/hooks/use-playlists";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { MetadataCard } from "@/components/cards/metadata-card";
import { MetadataCardActionsProvider } from "@/components/cards/metadata-card-actions-provider";
import { ConfirmAction } from "@/components/confirm-action";
import { LazyRender } from "@/components/lazy-render";
import { PageHeader } from "@/components/page-header";
import { PlaylistNameDialog } from "@/components/playlist-name-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

type PlaylistGate = "loading" | "error" | "missing" | "ready";

/**
 * A playlist of another profile (or a deleted one) answers 404 — the same not-found state the
 * old list-and-find produced when the id was absent from the caller's list.
 */
function resolvePlaylistGate(input: {
	playlistPending: boolean;
	itemsPending: boolean;
	playlistError: unknown;
	itemsError: boolean;
	hasPlaylist: boolean;
	hasItems: boolean;
}): PlaylistGate {
	if (input.playlistPending || input.itemsPending) return "loading";

	const notFound = input.playlistError instanceof ReelVaultError && input.playlistError.code === "not_found";
	if (notFound) return "missing";
	// A failed refetch with cached data keeps the header and the list on screen.
	if ((input.playlistError && !input.hasPlaylist) || (input.itemsError && !input.hasItems)) return "error";
	if (!input.hasPlaylist) return "missing";

	return "ready";
}

export default function PlaylistByIdPage({ id }: { id: string }) {
	const playlistQuery = usePlaylist(id);
	const playlist = playlistQuery.data;
	const itemsQuery = usePlaylistItems(id);
	const itemsResponse = itemsQuery.data;

	// The local order is what the user drags; it follows the server whenever the list refetches.
	const [items, setItems] = useState<PlaylistCardItem[]>(itemsResponse?.data ?? []);
	const [syncedResponse, setSyncedResponse] = useState<typeof itemsResponse>();
	if (itemsResponse !== syncedResponse) {
		setSyncedResponse(itemsResponse);
		if (itemsResponse) setItems(itemsResponse.data);
	}

	const reorder = useReorderPlaylistItems();
	const removeItem = useRemovePlaylistItem();

	usePageTitle(playlist ? (playlist.name ?? m.components_navbar_watchlist_link()) : m.navbar_playlists());

	const gate = resolvePlaylistGate({
		playlistPending: playlistQuery.isPending,
		itemsPending: itemsQuery.isPending,
		playlistError: playlistQuery.error,
		itemsError: itemsQuery.isError,
		hasPlaylist: Boolean(playlist),
		hasItems: itemsResponse !== undefined,
	});

	if (gate === "loading") {
		return (
			<main id="main-content" tabIndex={-1}>
				<AppLoadingState />
			</main>
		);
	}

	if (gate === "error") {
		return (
			<main id="main-content" tabIndex={-1} className="cinema-page">
				<div className="cinema-canvas">
					<AppErrorState
						title={m.web_playlists_fetch_failed()}
						description={m.web_check_connection()}
						error={playlistQuery.error ?? itemsQuery.error}
						onRetry={() => detach(Promise.all([playlistQuery.refetch(), itemsQuery.refetch()]))}
						className="max-w-xl"
					/>
				</div>
			</main>
		);
	}

	if (!playlist) {
		return (
			<main id="main-content" tabIndex={-1} className="cinema-page">
				<div className="cinema-canvas py-10">
					<AppEmptyState
						icon={ListMusic}
						title={m.web_playlists_not_found()}
						action={
							<Button type="button" variant="outline" nativeButton={false} render={<Link to="/playlists" />}>
								{m.web_playlists_all_playlists()}
							</Button>
						}
						className="mx-auto max-w-xl"
					/>
				</div>
			</main>
		);
	}

	const handleDragEnd = (event: DragEndEvent) => {
		if (event.canceled) return;

		// A second drag before the first save settles would send an out-of-order list; ignore it.
		if (reorder.isPending) return;

		const next = move(items, event);
		setItems(next);
		reorder.mutate({ playlistId: id, itemIds: next.map((item) => item.id) });
	};

	const hiddenCount = itemsResponse?.hiddenCount ?? 0;

	return (
		<div className="cinema-page">
			<PageHeader
				title={playlist.name ?? m.components_navbar_watchlist_link()}
				description={m.common_items_count({ count: playlist.itemCount })}
				actions={<PlaylistDetailActions playlist={playlist} />}
			/>

			<main id="main-content" tabIndex={-1} className="cinema-canvas flex flex-col gap-8 py-10">
				{hiddenCount > 0 && (
					<p role="note" className="border-border bg-muted/30 text-muted-foreground rounded-lg border px-4 py-3 text-sm">
						{m.web_playlists_hidden_titles({ count: hiddenCount })}
					</p>
				)}

				{items.length === 0 ? (
					<AppEmptyState
						icon={ListMusic}
						title={m.web_playlists_empty_items_heading()}
						description={m.web_playlists_empty_items_description()}
						action={
							<Button type="button" variant="outline" nativeButton={false} render={<Link to="/movies" />}>
								{m.components_navbar_search_catalog()}
							</Button>
						}
						className="mx-auto max-w-xl"
					/>
				) : (
					<MetadataCardActionsProvider>
						<DragDropProvider onDragEnd={handleDragEnd}>
							<ul aria-busy={reorder.isPending} className="poster-shelf lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
								{items.map((item, index) => (
									<PlaylistItemCell
										key={item.id}
										item={item}
										index={index}
										card={item.metadata}
										isRemoving={removeItem.isPending}
										onRemove={() => removeItem.mutate({ playlistId: id, itemId: item.id })}
									/>
								))}
							</ul>
						</DragDropProvider>
					</MetadataCardActionsProvider>
				)}
			</main>
		</div>
	);
}

function PlaylistDetailActions({ playlist }: { playlist: Playlist }) {
	const [renameOpen, setRenameOpen] = useState(false);
	const deletePlaylist = useDeletePlaylist();
	const navigate = useNavigate();

	// The system default list has no name to rename and cannot be deleted.
	if (playlist.kind === "watchlist") return null;

	return (
		<div className="flex flex-wrap items-center gap-2">
			<Button type="button" variant="outline" onClick={() => setRenameOpen(true)}>
				<Pencil aria-hidden="true" />
				{m.web_playlists_rename()}
			</Button>
			<ConfirmAction
				title={m.web_playlists_delete_title({ name: playlist.name ?? m.components_navbar_watchlist_link() })}
				description={m.web_playlists_delete_description()}
				confirmLabel={m.common_delete()}
				onConfirm={async () => {
					await deletePlaylist.mutateAsync(playlist.id);
					await navigate({ to: "/playlists" });
				}}
				trigger={
					<Button type="button" variant="destructive-outline">
						<Trash2 aria-hidden="true" />
						{m.common_delete()}
					</Button>
				}
			/>
			<PlaylistNameDialog open={renameOpen} onOpenChange={setRenameOpen} playlist={playlist} />
		</div>
	);
}

function PlaylistItemCell({
	item,
	index,
	card,
	isRemoving,
	onRemove,
}: {
	item: PlaylistCardItem;
	index: number;
	card: PlaylistCard | undefined;
	isRemoving: boolean;
	onRemove: () => void;
}) {
	const { ref, handleRef, isDragging } = useSortable({ id: item.id, index });
	const title = card?.title ?? m.web_playlists_title_unavailable();

	return (
		<li ref={ref} className={cn("flex min-w-0 flex-col gap-3", isDragging && "opacity-70")}>
			<LazyRender minHeight={320} rootMargin="350px 0px" className="flex min-w-0 justify-center">
				{() => {
					if (card) return <MetadataCard metadata={card} fluid />;

					return (
						<div className="border-border text-muted-foreground flex aspect-[2/3] w-full items-center justify-center rounded-xl border border-dashed p-4 text-center text-sm">
							{title}
						</div>
					);
				}}
			</LazyRender>

			<div className="flex items-center justify-between gap-2">
				<div className="flex min-w-0 items-center gap-1">
					<button
						ref={handleRef}
						type="button"
						aria-label={m.web_playlists_reorder_aria({ title })}
						className="text-muted-foreground hover:text-foreground cursor-grab touch-none rounded-md p-1 transition-colors active:cursor-grabbing"
					>
						<GripVertical className="size-4" aria-hidden="true" />
					</button>
					{item.status === "unavailable" && (
						<Badge tone="muted" variant="outline">
							{m.web_playlists_item_unavailable()}
						</Badge>
					)}
				</div>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					disabled={isRemoving}
					aria-label={m.web_playlists_remove_aria({ title })}
					title={m.web_playlists_remove()}
					onClick={onRemove}
				>
					<X aria-hidden="true" />
				</Button>
			</div>
		</li>
	);
}
