import type { ResourceActions } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { Copy, Download, ImageDown, MoreVertical, Pencil, RefreshCw, RotateCcw, Search, Share2, Shield } from "lucide-react";
import { usePlaybackMutations } from "@/client/hooks/use-me-playback";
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
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";
import { actionDecision, actionReason, isActionAllowed } from "@/utils/action-utils";

interface DetailsHeaderMenuProps {
	metadataId: string;
	playableMediaFileId?: string;
	/** Server-owned policy for this title; a missing action is not offered. */
	actions?: ResourceActions;
	/** Ambient values forwarded to plugin contributions in the details-dropdown slot. */
	pluginParams?: Record<string, string>;
	onCopyLink: () => void;
	onDownloadOpen: () => void;
	onRefreshMetadata: () => void;
	onRefreshImages: () => void;
	onIdentifyOpen: () => void;
	onCopyId: () => void;
}

export function DetailsHeaderMenu(props: DetailsHeaderMenuProps) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger aria-label={m.plugins_bugs_more_options()} render={<Button variant="outline" size="icon-lg" />}>
				<MoreVertical className="size-4" aria-hidden="true" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="w-64">
				<DetailsHeaderMenuContent {...props} />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** The popup items, rendered from server actions only (also used by the action tests). */
export function DetailsHeaderMenuContent({
	metadataId,
	playableMediaFileId,
	actions,
	pluginParams,
	onCopyLink,
	onDownloadOpen,
	onRefreshMetadata,
	onRefreshImages,
	onIdentifyOpen,
	onCopyId,
}: DetailsHeaderMenuProps) {
	const { resetProgress } = usePlaybackMutations(metadataId);
	const download = actionDecision(actions, "download");
	const canEdit = isActionAllowed(actions, "edit");
	const canRefresh = isActionAllowed(actions, "refresh");
	const canIdentify = isActionAllowed(actions, "identify");
	const showAdminTools = canEdit || canRefresh || canIdentify || isActionAllowed(actions, "manage");

	return (
		<>
			<DropdownMenuGroup>
				<DropdownMenuItem onClick={onCopyLink} className="cursor-pointer">
					<Share2 className="text-muted-foreground size-4" aria-hidden="true" />
					<span>{m.web_share()}</span>
				</DropdownMenuItem>
				{playableMediaFileId && (
					<DropdownMenuItem onClick={() => detach(resetProgress(playableMediaFileId, "title"))} className="cursor-pointer">
						<RotateCcw className="text-muted-foreground size-4" aria-hidden="true" />
						<span>{m.web_reset_title_progress()}</span>
					</DropdownMenuItem>
				)}
				{download && (
					<DropdownMenuItem
						disabled={!(download.allowed && playableMediaFileId)}
						title={download.allowed ? undefined : actionReason(download)}
						onClick={onDownloadOpen}
						className="cursor-pointer"
					>
						<Download className={download.allowed ? "text-primary size-4" : "text-muted-foreground size-4"} aria-hidden="true" />
						<span>{m.player_download_offline_mp4()}</span>
					</DropdownMenuItem>
				)}
			</DropdownMenuGroup>

			{/* PLUGIN SLOT (details-dropdown) — renders nothing when there is no contribution */}
			<PluginSlotHost name="details-dropdown" params={pluginParams} />

			{showAdminTools && (
				<>
					<DropdownMenuSeparator />
					<DropdownMenuGroup>
						<DropdownMenuLabel className="flex items-center">
							<Shield className="size-3" aria-hidden="true" />
							{m.common_admin_tools_full()}
						</DropdownMenuLabel>
						{canEdit && (
							<DropdownMenuItem
								nativeButton={false}
								render={<Link to="/admin/metadata/$id" params={{ id: metadataId }} />}
								className="cursor-pointer"
							>
								<Pencil className="text-primary size-4" aria-hidden="true" />
								<span>{m.common_edit()}</span>
							</DropdownMenuItem>
						)}
						{canRefresh && (
							<>
								<DropdownMenuItem onClick={onRefreshMetadata} className="cursor-pointer">
									<RefreshCw className="text-primary size-4" aria-hidden="true" />
									<span>{m.components_metadata_card_refresh_metadata()}</span>
								</DropdownMenuItem>
								<DropdownMenuItem onClick={onRefreshImages} className="cursor-pointer">
									<ImageDown className="text-primary size-4" aria-hidden="true" />
									<span>{m.components_metadata_card_force_artwork()}</span>
								</DropdownMenuItem>
							</>
						)}
						{canIdentify && (
							<DropdownMenuItem onClick={onIdentifyOpen} className="cursor-pointer">
								<Search className="text-primary size-4" aria-hidden="true" />
								<span>{m.components_metadata_card_change_match()}</span>
							</DropdownMenuItem>
						)}
						<DropdownMenuItem onClick={onCopyId} className="cursor-pointer">
							<Copy className="text-muted-foreground size-4" aria-hidden="true" />
							<span>{m.common_copy_id()}</span>
						</DropdownMenuItem>
					</DropdownMenuGroup>
				</>
			)}
		</>
	);
}
