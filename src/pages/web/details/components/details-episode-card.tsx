import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Check, RotateCcw } from "lucide-react";
import type { EpisodeDetailsItem } from "@/client/utils/fields";
import { ConfirmAction } from "@/components/confirm-action";
import { LazyRender } from "@/components/lazy-render";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";
import { preferredEpisodeMediaFile } from "@/utils/episode-play-navigation";
import { DetailsEpisodeContextMenu } from "./details-episode-context-menu";
import { DetailsEpisodeInfo } from "./details-episode-info";
import { DetailsEpisodePlayAction } from "./details-episode-play-action";
import { DetailsEpisodeThumbnail } from "./details-episode-thumbnail";

type EpisodeItem = EpisodeDetailsItem;

interface DetailsEpisodeCardProps {
	episode: EpisodeItem;
	episodePlayback?: {
		status?: string;
		progress?: { position?: number; duration?: number } | null;
	};
	isEpisodeMarking: boolean;
	isEpisodeUnmarking: boolean;
	isEpisodeResetting: boolean;
	onToggleWatched: (mediaFileId: string, isWatched: boolean, duration?: number) => void;
	onResetProgress: (mediaFileId: string) => void;
	onSelectForFiles: (ep: { id: string; number: number; title?: string | null }) => void;
	onRefreshEpisode?: (id: string) => void;
	onRefreshImage?: (id: string) => void;
}

export function DetailsEpisodeCard({
	episode,
	episodePlayback,
	isEpisodeMarking,
	isEpisodeUnmarking,
	isEpisodeResetting,
	onToggleWatched,
	onResetProgress,
	onSelectForFiles,
	onRefreshEpisode,
	onRefreshImage,
}: DetailsEpisodeCardProps) {
	const files = episode.mediaFiles;
	const defaultFile = preferredEpisodeMediaFile(files, episode.preferredMediaFileId);
	const mediaFileId = defaultFile?.id;
	const numberLabel = episode.absoluteNumber !== null ? `#${episode.absoluteNumber}` : `${episode.episodeNumber}`;
	const episodeTitle = `${numberLabel}. ${episode.title ?? m.details_episode_fallback({ number: String(episode.episodeNumber) })}`;
	const isWatched = episodePlayback?.status === "watched";
	const hasProgress = episodePlayback?.status === "in_progress" || (episodePlayback?.progress?.position ?? 0) > 0;
	const isEpisodePending = isEpisodeMarking || isEpisodeUnmarking || isEpisodeResetting;

	const handleToggle = () => {
		if (!mediaFileId || isEpisodePending) return;

		onToggleWatched(mediaFileId, isWatched, defaultFile.duration ?? undefined);
	};

	const handleReset = () => {
		if (!mediaFileId || isEpisodePending) return;

		onResetProgress(mediaFileId);
	};

	const episodeBody = (
		<>
			<DetailsEpisodeThumbnail imageId={episode.imageId} episodeTitle={episodeTitle} mediaFileId={mediaFileId} />

			<DetailsEpisodeInfo
				episode={episode}
				filesLength={files.length}
				defaultFile={defaultFile}
				isWatched={isWatched}
				episodePlayback={episodePlayback}
			/>
		</>
	);
	const episodeBodyClassName = "flex flex-1 flex-col gap-6 md:flex-row md:items-start";

	return (
		<LazyRender minHeight={160} rootMargin="250px 0px">
			{() => (
				<ContextMenu>
					<Card variant="interactive" className="group relative block">
						<CardContent>
							<div className="flex flex-col gap-6 md:flex-row md:items-start">
								{mediaFileId ? (
									<ContextMenuTrigger
										render={<Link to="/player/$id" params={{ id: mediaFileId }} preloadDelay={250} />}
										data-spatial
										aria-label={m.web_play_episodetitle({ episodeTitle })}
										onKeyDown={(event) => {
											// A keydown bubbled from nested content (e.g. the spoiler reveal) belongs to that control.
											if (event.target !== event.currentTarget) return;
											if (event.altKey || event.ctrlKey || event.metaKey) return;

											if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
												event.preventDefault();
												event.currentTarget.click();
											}
										}}
										className={episodeBodyClassName}
									>
										{episodeBody}
									</ContextMenuTrigger>
								) : (
									<ContextMenuTrigger className={episodeBodyClassName}>{episodeBody}</ContextMenuTrigger>
								)}

								<div className="shrink-0 self-center pt-2 md:pt-0 md:pl-4">
									<DetailsEpisodePlayAction
										files={files}
										defaultFile={defaultFile}
										mediaFileId={mediaFileId}
										episodeNumber={episode.episodeNumber}
										episodeTitle={episode.title}
										onSelectForFiles={onSelectForFiles}
										episodeId={episode.id}
									/>
								</div>
							</div>

							{/* Mark-watched and reset-progress controls: siblings of the card link, layered over the thumbnail corner. */}
							{mediaFileId && (
								<div className="absolute top-[calc(var(--card-spacing)+0.5rem)] left-[calc(var(--card-spacing)+0.5rem)] z-30 flex items-center gap-1.5">
									<Button
										tone="muted"
										shape="pill"
										type="button"
										variant="outline"
										size="icon"
										className="opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100 pointer-coarse:opacity-100"
										disabled={isEpisodePending}
										onClick={(e) => {
											e.preventDefault();
											e.stopPropagation();
											handleToggle();
										}}
										aria-label={
											isWatched
												? m.components_unmark_watched_named({ title: episodeTitle })
												: m.components_mark_watched_named({ title: episodeTitle })
										}
										title={isWatched ? m.components_unmark_watched() : m.components_mark_watched()}
									>
										{isEpisodeMarking || isEpisodeUnmarking ? (
											<Spinner size="sm" />
										) : (
											<Check className={cn("size-3.5", isWatched && "text-success")} aria-hidden="true" />
										)}
									</Button>

									{(hasProgress || isWatched) && (
										<ConfirmAction
											trigger={
												<Button
													tone="muted"
													shape="pill"
													type="button"
													variant="outline"
													size="icon"
													className="opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100 pointer-coarse:opacity-100"
													disabled={isEpisodePending}
													aria-label={m.web_reset_episode_progress({ episodeTitle })}
													title={m.components_cw_reset_progress()}
													onClick={(e) => {
														e.preventDefault();
														e.stopPropagation();
													}}
												>
													{isEpisodeResetting ? <Spinner size="sm" /> : <RotateCcw className="size-3.5" aria-hidden="true" />}
												</Button>
											}
											title={m.components_cw_reset_progress_confirm()}
											description={m.web_clear_episode_progress_warning()}
											confirmLabel={m.components_cw_reset_progress_button()}
											onConfirm={handleReset}
										/>
									)}
								</div>
							)}

							<div
								aria-hidden="true"
								className="from-primary to-primary/50 absolute inset-y-0 left-0 w-1 bg-linear-to-b opacity-0 transition-opacity duration-300 group-hover:opacity-100"
							/>
						</CardContent>
					</Card>

					<DetailsEpisodeContextMenu
						episodeId={episode.id}
						episodeNumber={episode.episodeNumber}
						episodeTitle={episodeTitle}
						files={files}
						mediaFileId={mediaFileId}
						isWatched={isWatched}
						hasProgress={hasProgress}
						isEpisodePending={isEpisodePending}
						onToggleWatched={handleToggle}
						onResetProgress={handleReset}
						onSelectForFiles={onSelectForFiles}
						onRefreshEpisode={onRefreshEpisode}
						onRefreshImage={onRefreshImage}
					/>
				</ContextMenu>
			)}
		</LazyRender>
	);
}
