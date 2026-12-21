import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Check, Copy, ImageDown, Info, Layers, Play, RefreshCw, RotateCcw, Shield } from "lucide-react";
import { useState } from "react";

import { useViewer } from "@/client/hooks/use-viewer";
import { ConfirmAction } from "@/components/confirm-action";
import {
	ContextMenuContent,
	ContextMenuGroup,
	ContextMenuItem,
	ContextMenuLabel,
	ContextMenuSeparator,
	ContextMenuShortcut,
	ContextMenuSub,
	ContextMenuSubContent,
	ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { DetailsEpisodePlaylistSubmenu } from "./details-episode-playlist-submenu";
import { type EpisodeVersionFile, getVersionSubtitle, getVersionTitle, handleCopyEpisodeLink, handleCopyId } from "./details-episode-utils";

interface DetailsEpisodeContextMenuProps {
	episodeId: string;
	episodeNumber: number;
	episodeTitle: string;
	files: EpisodeVersionFile[];
	mediaFileId?: string;
	isWatched: boolean;
	hasProgress: boolean;
	isEpisodePending: boolean;
	onToggleWatched: () => void;
	onResetProgress: () => void;
	onSelectForFiles: (ep: { id: string; number: number; title?: string | null }) => void;
	onRefreshEpisode?: (id: string) => void;
	onRefreshImage?: (id: string) => void;
}

export function DetailsEpisodeContextMenu({
	episodeId,
	episodeNumber,
	episodeTitle,
	files,
	mediaFileId,
	isWatched,
	hasProgress,
	isEpisodePending,
	onToggleWatched,
	onResetProgress,
	onSelectForFiles,
	onRefreshEpisode,
	onRefreshImage,
}: DetailsEpisodeContextMenuProps) {
	const { hasPermission } = useViewer();
	const canRefreshEpisode = hasPermission("metadata.refresh");
	const hasMultipleVersions = files.length > 1;
	// The confirm dialog lives outside the popup: selecting the item closes the menu and would unmount it.
	const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

	return (
		<>
			<ContextMenuContent className="w-64">
				<ContextMenuGroup>
					<ContextMenuLabel className="truncate">{episodeTitle}</ContextMenuLabel>
				</ContextMenuGroup>
				<ContextMenuSeparator />
				<ContextMenuGroup>
					{hasMultipleVersions ? (
						<ContextMenuSub>
							<ContextMenuSubTrigger className="cursor-pointer">
								<Layers className="text-primary size-4" aria-hidden="true" />
								<span>{m.web_play_version_count({ filesCount: files.length })}</span>
							</ContextMenuSubTrigger>
							<ContextMenuSubContent className="w-72">
								{files.map((file, idx) => (
									<ContextMenuItem
										key={file.id}
										render={<Link to="/player/$id" params={{ id: file.id }} preloadDelay={250} />}
										className="cursor-pointer"
									>
										<Play className="text-primary size-3.5 shrink-0" aria-hidden="true" />
										<div className="flex min-w-0 flex-1 flex-col gap-0.5">
											<div className="flex items-center gap-1.5 truncate text-sm font-medium">
												<span className="truncate">{getVersionTitle(file, idx)}</span>
												{file.isDefault && <span className="text-primary text-xs">{m.web_default()}</span>}
											</div>
											<span className="text-muted-foreground truncate text-xs">{getVersionSubtitle(file)}</span>
										</div>
									</ContextMenuItem>
								))}
							</ContextMenuSubContent>
						</ContextMenuSub>
					) : (
						mediaFileId && (
							<ContextMenuItem
								render={<Link to="/player/$id" params={{ id: mediaFileId }} preloadDelay={250} />}
								className="cursor-pointer"
							>
								<Play className="fill-primary/20 text-primary size-4" aria-hidden="true" />
								<span>{m.web_play_episode()}</span>
								<ContextMenuShortcut>{m.common_key_enter()}</ContextMenuShortcut>
							</ContextMenuItem>
						)
					)}
					<ContextMenuItem
						onClick={() =>
							onSelectForFiles({
								id: episodeId,
								number: episodeNumber,
								title: episodeTitle,
							})
						}
						className="cursor-pointer"
					>
						<Info className="text-muted-foreground size-4" aria-hidden="true" />
						<span>{m.web_files_info_with_count({ count: files.length })}</span>
					</ContextMenuItem>
					<ContextMenuItem
						onClick={() => {
							detach(handleCopyEpisodeLink(mediaFileId));
						}}
						className="cursor-pointer"
					>
						<Copy className="text-muted-foreground size-4" aria-hidden="true" />
						<span>{m.common_copy_link()}</span>
					</ContextMenuItem>
					<DetailsEpisodePlaylistSubmenu episodeId={episodeId} />
				</ContextMenuGroup>

				{mediaFileId && (
					<>
						<ContextMenuSeparator />
						<ContextMenuGroup>
							<ContextMenuItem disabled={isEpisodePending} onClick={onToggleWatched} className="cursor-pointer">
								<Check className={cn("size-4", isWatched ? "text-success" : "text-muted-foreground")} aria-hidden="true" />
								<span>{isWatched ? m.components_unmark_watched() : m.components_mark_watched()}</span>
							</ContextMenuItem>
							{(hasProgress || isWatched) && (
								<ContextMenuItem disabled={isEpisodePending} onClick={() => setIsResetConfirmOpen(true)} className="cursor-pointer">
									<RotateCcw className="text-muted-foreground size-4" aria-hidden="true" />
									<span>{m.components_cw_reset_progress_button()}</span>
								</ContextMenuItem>
							)}
						</ContextMenuGroup>
					</>
				)}

				{canRefreshEpisode && (
					<>
						<ContextMenuSeparator />
						<ContextMenuGroup>
							<ContextMenuLabel className="flex items-center">
								<Shield className="size-3" aria-hidden="true" />
								{m.common_admin_tools()}
							</ContextMenuLabel>
							{onRefreshEpisode && (
								<ContextMenuItem onClick={() => onRefreshEpisode(episodeId)} className="cursor-pointer">
									<RefreshCw className="text-primary size-4" aria-hidden="true" />
									<span>{m.components_media_files_refresh_episode_metadata()}</span>
								</ContextMenuItem>
							)}
							{onRefreshImage && (
								<ContextMenuItem onClick={() => onRefreshImage(episodeId)} className="cursor-pointer">
									<ImageDown className="text-primary size-4" aria-hidden="true" />
									<span>{m.web_force_download_thumbnail()}</span>
								</ContextMenuItem>
							)}
							<ContextMenuItem
								onClick={() => {
									detach(handleCopyId(episodeId));
								}}
								className="cursor-pointer"
							>
								<Copy className="text-muted-foreground size-4" aria-hidden="true" />
								<span>{m.web_copy_episode_id()}</span>
							</ContextMenuItem>
						</ContextMenuGroup>
					</>
				)}
			</ContextMenuContent>
			<ConfirmAction
				open={isResetConfirmOpen}
				onOpenChange={setIsResetConfirmOpen}
				title={m.components_cw_reset_progress_confirm()}
				description={m.web_clear_episode_progress_warning()}
				confirmLabel={m.components_cw_reset_progress_button()}
				onConfirm={onResetProgress}
			/>
		</>
	);
}
