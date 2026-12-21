import type { MediaFileListItem, RequireFields } from "@reelvault/sdk";
import { Link, useNavigate } from "@tanstack/react-router";
import { AudioLines, Clock, FileVideo, HardDrive, Pencil, Play, Subtitles, Trash2 } from "lucide-react";

import { useLibraryLookup } from "@/client/hooks/use-libraries";
import type { adminMediaFileFields } from "@/client/utils/fields";
import { ConfirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatDuration } from "@/utils/duration-utils";
import { formatFileSize } from "@/utils/file-utils";

import { MediaFileListContextMenu } from "./media-file-list-context-menu";

type MediaListRow = RequireFields<MediaFileListItem, typeof adminMediaFileFields> & Pick<MediaFileListItem, "configuration">;

interface MediaFileListCardProps {
	file: MediaListRow;
	isDeleting: boolean;
	selected: boolean;
	onToggleSelect: (id: string) => void;
	onDelete: (id: string, fileName: string) => Promise<unknown>;
}

export function MediaFileListCard({ file, isDeleting, onDelete, selected, onToggleSelect }: MediaFileListCardProps) {
	const navigate = useNavigate();
	const { library } = useLibraryLookup();
	const libraryName = library(file.libraryId)?.name;

	return (
		<ContextMenu>
			<ContextMenuTrigger render={<Card variant="interactive" />} className="group flex flex-col">
				<CardContent className="flex flex-col gap-4">
					<div className="flex items-start justify-between gap-3">
						<div className="flex min-w-0 items-center gap-3">
							<input
								type="checkbox"
								className="accent-primary size-4 shrink-0"
								checked={selected}
								onChange={() => onToggleSelect(file.id)}
								aria-label={m.admin_media_select_file_named({ fileName: file.fileName })}
							/>
							<div className="border-border/80 bg-muted/40 text-primary flex size-11 shrink-0 items-center justify-center rounded-xl border shadow-2xs">
								<FileVideo className="size-5" />
							</div>
							<div className="min-w-0">
								<p className="text-foreground truncate text-sm font-semibold tracking-tight" title={file.fileName}>
									{file.fileName}
								</p>
								<p className="text-muted-foreground mt-0.5 truncate font-mono text-xs" title={file.configuration?.filePath}>
									{file.configuration?.filePath}
								</p>
							</div>
						</div>

						{/* Touch and TV input has no hover: actions stay visible on coarse pointers, and keyboard focus reveals them. */}
						<div className="flex shrink-0 items-center gap-1 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 pointer-coarse:opacity-100">
							<Button
								variant="ghost"
								size="icon"
								nativeButton={false}
								render={<Link to="/player/$id" params={{ id: file.id }} preloadDelay={250} target="_blank" rel="noopener noreferrer" />}
								title={m.admin_metadata_open_in_player()}
								aria-label={m.admin_media_open_in_player_named({ fileName: file.fileName })}
							>
								<Play className="text-muted-foreground size-3.5" />
							</Button>
							<Button
								variant="ghost"
								size="icon"
								nativeButton={false}
								render={<Link to="/admin/media/$id" params={{ id: file.id }} preloadDelay={250} />}
								title={m.admin_media_edit_file()}
								aria-label={m.admin_media_edit_file_named({ fileName: file.fileName })}
							>
								<Pencil className="text-muted-foreground size-3.5" />
							</Button>
							<ConfirmAction
								trigger={
									<Button
										variant="destructive-ghost"
										size="icon"
										disabled={isDeleting}
										title={m.admin_logs_delete_file()}
										aria-label={m.admin_media_delete_file_named({ fileName: file.fileName })}
									>
										<Trash2 className="size-3.5" />
									</Button>
								}
								title={m.admin_media_delete_entry_confirm()}
								description={m.admin_media_entry_detach_notice_full({ fileName: file.fileName })}
								confirmLabel={m.admin_logs_delete_file()}
								onConfirm={() => onDelete(file.id, file.fileName)}
							/>
						</div>
					</div>

					<div className="flex flex-wrap items-center gap-1.5">
						{libraryName && (
							<Badge weight="normal" variant="outline" size="sm">
								{libraryName}
							</Badge>
						)}
						{file.qualityTag && (
							<Badge variant="secondary" size="sm" font="mono">
								{file.qualityTag}
							</Badge>
						)}
						{file.source && (
							<Badge variant="outline" size="sm" font="mono">
								{file.source}
							</Badge>
						)}
						{file.formatName && (
							<span className="border-border/70 bg-muted/20 text-muted-foreground rounded-md border px-1.5 py-0.5 font-mono text-xs">
								{file.formatName}
							</span>
						)}
						{file.isDefault && (
							<Badge variant="default" size="sm">
								{m.common_default_badge()}
							</Badge>
						)}
					</div>

					<div className="border-border/50 text-muted-foreground flex items-center justify-between border-t pt-3 font-mono text-xs">
						<div className="flex items-center gap-3">
							{file.size !== null && file.size > 0 ? (
								<span className="flex items-center gap-1">
									<HardDrive className="text-primary size-3" />
									<span className="tabular-nums">{formatFileSize(file.size)}</span>
								</span>
							) : null}
							<span className="flex items-center gap-1">
								<Clock className="size-3" />
								<span className="tabular-nums">{formatDuration(file.duration)}</span>
							</span>
						</div>

						<div className="flex items-center gap-2">
							{file.audioStreamCount > 0 && (
								<span
									className="flex items-center gap-1 text-xs"
									title={m.admin_media_audio_tracks_count_title({ count: file.audioStreamCount })}
								>
									<AudioLines className="text-primary size-3" />
									<span>{file.audioStreamCount}</span>
								</span>
							)}
							{file.subtitleCount > 0 && (
								<span
									className="flex items-center gap-1 text-xs"
									title={m.admin_media_subtitle_tracks_count_title({ count: file.subtitleCount })}
								>
									<Subtitles className="text-primary size-3" />
									<span>{file.subtitleCount}</span>
								</span>
							)}
						</div>
					</div>
				</CardContent>
			</ContextMenuTrigger>

			<MediaFileListContextMenu
				file={file}
				isDeleting={isDeleting}
				onDelete={onDelete}
				onOpenReassign={() => detach(navigate({ to: "/admin/media/$id/reassign", params: { id: file.id } }))}
			/>
		</ContextMenu>
	);
}
