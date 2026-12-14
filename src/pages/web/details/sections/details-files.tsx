import type { ResourceActions } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Clock, FileVideo, Folder, HardDrive, Layers, Play, RefreshCw } from "lucide-react";
import { usePlaybackProgress } from "@/client/hooks/use-me-playback";
import { useMediaFilesByMetadata, useRefreshMediaFile } from "@/client/hooks/use-media";
import { useViewer } from "@/client/hooks/use-viewer";
import { AppErrorState } from "@/components/app-states";
import { QuerySection } from "@/components/query-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuGroup,
	ContextMenuItem,
	ContextMenuLabel,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { getVersionLabel } from "@/pages/player/utils/player-utils";
import { m } from "@/paraglide/messages";
import { actionDecision, actionReason } from "@/utils/action-utils";
import { formatDuration } from "@/utils/duration-utils";
import { formatFileSize, parentFolderPath } from "@/utils/file-utils";
import { formatBitrate } from "@/utils/format-utils";
import { DetailsSection } from "../components/details-section";

export function DetailsFiles({ metadataId, actions }: { metadataId: string; actions?: ResourceActions }) {
	// The version list is the shared projected media-files query; per-file progress is the viewer's playback progress.
	const { data: files, isPending, isError, error, refetch: refetchFiles } = useMediaFilesByMetadata(metadataId);
	const { data: playback } = usePlaybackProgress(metadataId);
	const play = actionDecision(actions, "play");
	const { hasPermission } = useViewer();
	const canManageFiles = hasPermission("media.manage");
	const { refreshMediaFile, refreshingMediaFileId } = useRefreshMediaFile(metadataId);

	return (
		<QuerySection
			data={files}
			isPending={isPending}
			isError={isError}
			error={error}
			isEmpty={(loadedFiles) => loadedFiles.length <= 1}
			loading={
				<DetailsSection title={m.web_available_video_versions()}>
					<div className="space-y-3" role="status" aria-label={m.components_states_loading()} aria-busy="true">
						<Skeleton className="h-28 w-full" />
						<Skeleton className="h-28 w-full" />
					</div>
				</DetailsSection>
			}
			errorSlot={
				<DetailsSection title={m.web_available_video_versions()}>
					<AppErrorState
						title={m.web_versions_fetch_failed()}
						description={m.web_check_connection()}
						error={error}
						onRetry={() => detach(refetchFiles())}
					/>
				</DetailsSection>
			}
		>
			{(loadedFiles) => {
				// Same name + size in different folders is a legitimate second copy, not a
				// Identical files on two mounted roots describe one playable version. Keep
				// one row per fingerprint, prefer the copy that carries progress, and show
				// how many paths the version has instead of rendering duplicate cards.
				const groups = new Map<string, Array<(typeof loadedFiles)[number]>>();
				for (const file of loadedFiles) {
					const key = `${file.fileName}|${file.size ?? "unknown"}`;
					const group = groups.get(key);
					if (group) group.push(file);
					else groups.set(key, [file]);
				}
				const versions = [...groups.values()].flatMap((group) => {
					const file = group.find((candidate) => playback?.fileProgress?.[candidate.id] !== undefined) ?? group[0];
					if (!file) return [];

					return [{ file, copies: group.length, paths: group.map((candidate) => parentFolderPath(candidate.filePath)) }];
				});

				return (
					<DetailsSection title={m.web_available_video_versions()}>
						<div className="flex flex-col gap-3">
							{versions.map(({ file, copies, paths }, index) => {
								const versionTitle = getVersionLabel(file.edition, file.qualityTag, index);
								const parentPath = paths[0] ?? "";

								// Server returns per-file playback status (fileProgress) — index by file id.
								const progress = playback?.fileProgress?.[file.id];
								const progressPercent = progress?.progress?.duration
									? Math.round((progress.progress.position / progress.progress.duration) * 100)
									: 0;

								return (
									<ContextMenu key={file.id}>
										<ContextMenuTrigger render={<Card variant="interactive" />} className="group relative">
											<CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
												<div className="flex items-start gap-3.5 sm:items-center">
													<div className="border-border/55 bg-background flex size-11 shrink-0 items-center justify-center rounded-lg border shadow-xs">
														<FileVideo className="text-primary size-5" aria-hidden="true" />
													</div>
													<div className="flex flex-col gap-1">
														<div className="flex flex-wrap items-center gap-2">
															<h3 className="text-foreground text-base font-semibold tracking-tight">{versionTitle}</h3>
															{file.qualityTag && <Badge size="sm">{file.qualityTag}</Badge>}
															{copies > 1 && (
																<Badge size="sm" title={m.web_file_copies_hint()}>
																	{m.web_file_copies_badge({ count: copies })}
																</Badge>
															)}
															{progress?.status === "watched" && <Badge variant="success">{m.common_watched_badge()}</Badge>}
															{progress?.status === "in_progress" && (
																<Badge variant="primary">{m.common_percent_value({ value: progressPercent })}</Badge>
															)}
															{file.source && (
																<Badge tone="muted" variant="outline">
																	{file.source}
																</Badge>
															)}
														</div>
														{progress?.status === "in_progress" && (
															<div className="bg-muted mt-2 h-1 overflow-hidden rounded-full">
																<div className="bg-primary h-full" style={{ width: `${progressPercent}%` }} />
															</div>
														)}

														<div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
															{file.duration != null && file.duration > 0 && (
																<div className="flex items-center gap-1.5">
																	<Clock className="size-3.5" aria-hidden="true" />
																	<span>{formatDuration(file.duration)}</span>
																</div>
															)}
															{file.size != null && file.size > 0 && (
																<div className="flex items-center gap-1.5">
																	<HardDrive className="size-3.5" aria-hidden="true" />
																	<span>{formatFileSize(file.size)}</span>
																</div>
															)}
															{file.bitRate != null && file.bitRate > 0 && (
																<div className="flex items-center gap-1.5">
																	<Layers className="size-3.5" aria-hidden="true" />
																	<span>{formatBitrate(file.bitRate)}</span>
																</div>
															)}
															{file.formatName && (
																<Badge variant="muted" size="sm" font="mono">
																	{file.formatName}
																</Badge>
															)}
														</div>
														{parentPath && (
															<span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs" title={parentPath}>
																<Folder className="size-3.5 shrink-0" aria-hidden="true" />
																<span className="truncate">{m.web_file_folder_line({ folder: parentPath })}</span>
															</span>
														)}
													</div>
												</div>

												<div className="flex items-center justify-end pt-2 sm:pt-0">
													{canManageFiles && (
														<Button
															variant="outline"
															size="icon"
															className="mr-2"
															disabled={refreshingMediaFileId === file.id}
															onClick={() => refreshMediaFile(file.id)}
															aria-label={m.web_refresh_file_info_named({ version: versionTitle })}
															title={m.web_refresh_file_info()}
														>
															<RefreshCw
																className={cn("size-3.5", refreshingMediaFileId === file.id && "animate-spin")}
																aria-hidden="true"
															/>
														</Button>
													)}
													<Button
														nativeButton={false}
														render={<Link to="/player/$id" params={{ id: file.id }} preloadDelay={250} />}
														disabled={play !== undefined && !play.allowed}
														title={play?.allowed === false ? actionReason(play) : undefined}
														aria-label={m.web_play_version_named({ version: versionTitle })}
														className="w-full sm:w-auto"
													>
														<Play className="size-3 transition-transform group-hover:scale-110" aria-hidden="true" />
														{m.components_metadata_card_play()}
													</Button>
												</div>
											</CardContent>
										</ContextMenuTrigger>
										<ContextMenuContent>
											<ContextMenuGroup>
												<ContextMenuLabel>{versionTitle}</ContextMenuLabel>
											</ContextMenuGroup>
											<ContextMenuItem
												render={<Link to="/player/$id" params={{ id: file.id }} preloadDelay={250} />}
												disabled={play !== undefined && !play.allowed}
												title={play?.allowed === false ? actionReason(play) : undefined}
											>
												{m.components_metadata_card_play()}
											</ContextMenuItem>
											{canManageFiles && (
												<>
													<ContextMenuSeparator />
													<ContextMenuItem disabled={refreshingMediaFileId === file.id} onClick={() => refreshMediaFile(file.id)}>
														{m.web_refresh_file_info()}
													</ContextMenuItem>
												</>
											)}
										</ContextMenuContent>
									</ContextMenu>
								);
							})}
						</div>
					</DetailsSection>
				);
			}}
		</QuerySection>
	);
}
