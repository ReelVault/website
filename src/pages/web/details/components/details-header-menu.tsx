import type { ActionDecision, ResourceActions } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { Copy, Download, ImageDown, MoreVertical, Pencil, RefreshCw, RotateCcw, Search, Share2, Shield } from "lucide-react";
import { useState } from "react";
import { usePlaybackMutations } from "@/client/hooks/use-me-playback";
import { ConfirmAction } from "@/components/confirm-action";
import { preloadIdentifyDialog, preloadOfflineDownloadDialog } from "@/components/lazy-dialog-preloads";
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
import type { DetailsSuggestionState } from "./details-play-button";

/** Intent warmers: fetch the lazy dialog chunks on item hover/focus. */
const warmOfflineDownloadDialog = () => detach(preloadOfflineDownloadDialog());
const warmIdentifyDialog = () => detach(preloadIdentifyDialog());

interface DetailsHeaderMenuProps {
	metadataId: string;
	playableMediaFileId?: string;
	/** Suggestion query state; explains a download disabled for a missing playable file. */
	suggestionState?: DetailsSuggestionState;
	/** Server-owned policy for this title; a missing action is not offered. */
	actions?: ResourceActions;
	/** Ambient values forwarded to plugin contributions in the details-dropdown slot. */
	pluginParams?: Record<string, string>;
	onCopyLink: () => void;
	onDownloadOpen: () => void;
	onRefreshMetadata: () => void;
	onRefreshImages: () => void;
	/** A metadata refresh for this title is already running; its item stays disabled until it settles. */
	isRefreshingMetadata?: boolean;
	/** An artwork refresh for this title is already running; its item stays disabled until it settles. */
	isRefreshingImages?: boolean;
	onIdentifyOpen: () => void;
	onCopyId: () => void;
	/** Fired on refresh-item hover/focus (helper-module prefetch; no UI change). */
	onWarmRefresh?: () => void;
}

export function DetailsHeaderMenu(props: DetailsHeaderMenuProps) {
	const { metadataId, playableMediaFileId } = props;
	const { resetProgress } = usePlaybackMutations(metadataId);
	// The confirm dialog lives outside the popup: selecting the item closes the menu and would unmount it.
	const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger aria-label={m.plugins_bugs_more_options()} render={<Button variant="outline" size="icon-lg" />}>
					<MoreVertical className="size-4" aria-hidden="true" />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start" className="w-64">
					<DetailsHeaderMenuContent {...props} onResetTitleRequest={() => setIsResetConfirmOpen(true)} />
				</DropdownMenuContent>
			</DropdownMenu>
			{playableMediaFileId && (
				<ConfirmAction
					open={isResetConfirmOpen}
					onOpenChange={setIsResetConfirmOpen}
					title={m.components_cw_reset_progress_confirm()}
					description={m.components_cw_clear_progress_warning()}
					confirmLabel={m.components_cw_reset_progress_button()}
					onConfirm={() => resetProgress(playableMediaFileId, "title")}
				/>
			)}
		</>
	);
}

interface DetailsHeaderMenuContentProps extends DetailsHeaderMenuProps {
	/** Opens the reset confirmation owned by DetailsHeaderMenu. */
	onResetTitleRequest?: () => void;
}

/** Why the download item is disabled: the server refusal when policy denies
 * it; when policy allows it but no playable file arrived, the suggestion
 * state decides — a settled read has no file to download, a failed read is
 * a connection problem, and a pending one settles before the menu closes. */
function resolveDownloadReason(
	download: ActionDecision | undefined,
	playableMediaFileId: string | undefined,
	suggestionState: DetailsSuggestionState | undefined,
): string | undefined {
	if (download && !download.allowed) return actionReason(download);
	if (!download?.allowed || playableMediaFileId) return undefined;
	if (suggestionState === "failed") return m.web_check_connection();
	if (suggestionState !== "pending") return m.downloads_no_media_file();

	return undefined;
}

/** The popup items, rendered from server actions only (also used by the action tests). */
export function DetailsHeaderMenuContent({
	metadataId,
	playableMediaFileId,
	suggestionState,
	actions,
	pluginParams,
	onCopyLink,
	onDownloadOpen,
	onRefreshMetadata,
	onRefreshImages,
	isRefreshingMetadata,
	isRefreshingImages,
	onIdentifyOpen,
	onCopyId,
	onWarmRefresh,
	onResetTitleRequest,
}: DetailsHeaderMenuContentProps) {
	const download = actionDecision(actions, "download");
	const canEdit = isActionAllowed(actions, "edit");
	const canRefresh = isActionAllowed(actions, "refresh");
	const canIdentify = isActionAllowed(actions, "identify");
	const showAdminTools = canEdit || canRefresh || canIdentify || isActionAllowed(actions, "manage");
	const warmDownload = warmOfflineDownloadDialog;
	const warmIdentify = warmIdentifyDialog;
	const downloadReason = resolveDownloadReason(download, playableMediaFileId, suggestionState);

	return (
		<>
			<DropdownMenuGroup>
				<DropdownMenuItem onClick={onCopyLink} className="cursor-pointer">
					<Share2 className="text-muted-foreground size-4" aria-hidden="true" />
					<span>{m.web_share()}</span>
				</DropdownMenuItem>
				{playableMediaFileId && (
					<DropdownMenuItem onClick={onResetTitleRequest} className="cursor-pointer">
						<RotateCcw className="text-muted-foreground size-4" aria-hidden="true" />
						<span>{m.web_reset_title_progress()}</span>
					</DropdownMenuItem>
				)}
				{download && (
					<DropdownMenuItem
						disabled={!(download.allowed && playableMediaFileId)}
						title={downloadReason}
						onClick={onDownloadOpen}
						onPointerEnter={warmDownload}
						onFocus={warmDownload}
						className="cursor-pointer"
					>
						<Download className={download.allowed ? "text-primary size-4" : "text-muted-foreground size-4"} aria-hidden="true" />
						<span>{m.player_download_offline_mp4()}</span>
						{downloadReason && <span className="text-muted-foreground text-xs">{downloadReason}</span>}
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
								<DropdownMenuItem
									disabled={isRefreshingMetadata === true}
									onClick={onRefreshMetadata}
									onPointerEnter={onWarmRefresh}
									onFocus={onWarmRefresh}
									className="cursor-pointer"
								>
									<RefreshCw className="text-primary size-4" aria-hidden="true" />
									<span>{m.components_metadata_card_refresh_metadata()}</span>
								</DropdownMenuItem>
								<DropdownMenuItem
									disabled={isRefreshingImages === true}
									onClick={onRefreshImages}
									onPointerEnter={onWarmRefresh}
									onFocus={onWarmRefresh}
									className="cursor-pointer"
								>
									<ImageDown className="text-primary size-4" aria-hidden="true" />
									<span>{m.components_metadata_card_force_artwork()}</span>
								</DropdownMenuItem>
							</>
						)}
						{canIdentify && (
							<DropdownMenuItem onClick={onIdentifyOpen} onPointerEnter={warmIdentify} onFocus={warmIdentify} className="cursor-pointer">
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
