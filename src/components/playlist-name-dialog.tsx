import type { Playlist } from "@reelvault/sdk";
import { useState } from "react";

import { useCreatePlaylist, useRenamePlaylist } from "@/client/hooks/use-playlists";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";

interface PlaylistNameDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** The playlist to rename. Omitted, the dialog creates a playlist. */
	playlist?: Playlist;
	/** Receives the playlist this dialog created. */
	onCreated?: (playlist: Playlist) => void;
}

/** Create and rename share one dialog; the form lives inside the content, so each opening starts from the current name. */
export function PlaylistNameDialog({ open, onOpenChange, playlist, onCreated }: PlaylistNameDialogProps) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent size="md">
				<PlaylistNameForm
					playlist={playlist}
					onCancel={() => onOpenChange(false)}
					onDone={(created) => {
						onOpenChange(false);
						if (created !== undefined) onCreated?.(created);
					}}
				/>
			</DialogContent>
		</Dialog>
	);
}

function PlaylistNameForm({
	playlist,
	onCancel,
	onDone,
}: {
	playlist: Playlist | undefined;
	onCancel: () => void;
	onDone: (created?: Playlist) => void;
}) {
	const [name, setName] = useState(playlist?.name ?? "");
	const [invalid, setInvalid] = useState(false);
	const createPlaylist = useCreatePlaylist();
	const renamePlaylist = useRenamePlaylist();
	const isPending = createPlaylist.isPending || renamePlaylist.isPending;
	const isRename = playlist !== undefined;

	const submit = () => {
		const trimmed = name.trim();
		if (trimmed === "") {
			setInvalid(true);

			return;
		}

		if (playlist === undefined) {
			createPlaylist.mutate(trimmed, { onSuccess: (created) => onDone(created) });

			return;
		}

		if (trimmed === playlist.name) {
			onDone();

			return;
		}

		renamePlaylist.mutate({ playlistId: playlist.id, name: trimmed }, { onSuccess: () => onDone() });
	};

	return (
		<form
			className="flex flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault();
				submit();
			}}
		>
			<DialogHeader>
				<DialogTitle>{isRename ? m.web_playlists_rename_title() : m.web_playlists_new()}</DialogTitle>
				<DialogDescription>{isRename ? m.web_playlists_rename_description() : m.web_playlists_create_description()}</DialogDescription>
			</DialogHeader>

			<div className="flex flex-col gap-1.5">
				<Label htmlFor="playlist-name">{m.common_name()}</Label>
				<Input
					id="playlist-name"
					name="name"
					value={name}
					placeholder={m.web_playlists_name_placeholder()}
					aria-invalid={invalid}
					aria-describedby={invalid ? "playlist-name-error" : undefined}
					onChange={(event) => {
						setName(event.target.value);
						setInvalid(false);
					}}
				/>
				{invalid && (
					<p id="playlist-name-error" role="alert" className="text-destructive text-sm">
						{m.web_playlists_name_required()}
					</p>
				)}
			</div>

			<DialogFooter>
				<Button type="button" variant="outline" onClick={onCancel}>
					{m.common_cancel()}
				</Button>
				<Button type="submit" disabled={isPending}>
					{isRename ? m.common_save() : m.web_playlists_create_submit()}
				</Button>
			</DialogFooter>
		</form>
	);
}
