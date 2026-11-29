import { cn } from "cn";
import {
	FastForward,
	Maximize,
	Minimize,
	Pause,
	PictureInPicture2,
	Play,
	Rewind,
	SkipForward,
	Volume1,
	Volume2,
	VolumeX,
} from "lucide-react";
import { type ReactNode, useSyncExternalStore } from "react";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useSeekStep } from "../hooks/use-player-local-preferences";
import { usePlayerActions, usePlayerNextEpisode, usePlayerStatus, usePlayerVolume } from "../player-context";
import { MAX_PLAYER_VOLUME } from "../utils/player-audio-boost";
import { toggleFullscreen, togglePiP, togglePlayPause } from "../utils/player-utils";
import { PlayerChapterControls } from "./player-chapter-controls";
import { PlayerControlButton } from "./player-control-button";
import { PlayerProgressBar } from "./player-progress-bar";

export function PlayerFooter({ children }: { children: ReactNode }) {
	const seekStep = useSeekStep();
	const { nextEpisode, playNextEpisode } = usePlayerNextEpisode();
	const actions = usePlayerActions();
	const { isPaused } = usePlayerStatus();
	const { volume, isMuted } = usePlayerVolume();

	const isFullscreen = useSyncExternalStore(
		(notify) => {
			document.addEventListener("fullscreenchange", notify);

			return () => document.removeEventListener("fullscreenchange", notify);
		},
		() => Boolean(document.fullscreenElement),
		() => false,
	);

	const isPiP = useSyncExternalStore(
		(notify) => {
			document.addEventListener("enterpictureinpicture", notify);
			document.addEventListener("leavepictureinpicture", notify);

			return () => {
				document.removeEventListener("enterpictureinpicture", notify);
				document.removeEventListener("leavepictureinpicture", notify);
			};
		},
		() => Boolean(document.pictureInPictureElement),
		() => false,
	);

	// -------------------------------------------------------------------------
	// -------------------------------------------------------------------------

	const isBoosted = volume > 1 && !isMuted;
	let VolumeIcon = Volume2;
	if (isMuted || volume === 0) VolumeIcon = VolumeX;
	else if (volume < 0.5) VolumeIcon = Volume1;

	let volumeDescription: string;
	if (isMuted) volumeDescription = m.player_unmute();
	else if (isBoosted) volumeDescription = m.player_mute_boosted({ percent: Math.round(volume * 100) });
	else volumeDescription = m.player_mute();

	const handleFullscreen = () => toggleFullscreen(actions.videoRef.current);

	// -------------------------------------------------------------------------
	// PiP
	// -------------------------------------------------------------------------

	const handlePip = () => {
		const video = actions.videoRef.current;
		if (video) togglePiP(video);
	};

	// -------------------------------------------------------------------------
	// Play / Pause
	// -------------------------------------------------------------------------

	const handlePlay = () => {
		const video = actions.videoRef.current;
		if (video) actions.setUserPlayIntent(togglePlayPause(video));
	};

	// -------------------------------------------------------------------------
	// Seek by the stored step
	// -------------------------------------------------------------------------

	const seekRelative = (delta: number) => {
		const video = actions.videoRef.current;
		if (!video) return;

		detach(() => actions.seek(actions.getAbsoluteTime(video.currentTime) + delta));
	};

	return (
		<div className="flex w-full flex-col gap-1">
			<PlayerProgressBar />

			<div className="flex w-full flex-wrap items-center justify-between gap-y-2">
				<div className="flex items-center gap-2 sm:gap-3">
					<PlayerControlButton
						description={isPaused ? m.player_play_action() : m.player_pause_action()}
						variant="primary"
						render={
							<button
								type="button"
								onClick={handlePlay}
								aria-label={isPaused ? m.player_play_action() : m.player_pause_action()}
								aria-pressed={!isPaused}
							/>
						}
					>
						{isPaused ? <Play className="ml-0.5 size-5 fill-current" /> : <Pause className="size-5 fill-current" />}
					</PlayerControlButton>

					<PlayerChapterControls />

					<PlayerControlButton
						description={m.player_seek_back_seconds({ seconds: seekStep })}
						render={
							<button
								type="button"
								onClick={() => seekRelative(-seekStep)}
								aria-label={m.player_seek_back_seconds({ seconds: seekStep })}
							/>
						}
					>
						<Rewind className="size-5" />
					</PlayerControlButton>

					<PlayerControlButton
						description={m.player_seek_forward_seconds({ seconds: seekStep })}
						render={
							<button
								type="button"
								onClick={() => seekRelative(seekStep)}
								aria-label={m.player_seek_forward_seconds({ seconds: seekStep })}
							/>
						}
					>
						<FastForward className="size-5" />
					</PlayerControlButton>

					{nextEpisode && (
						<PlayerControlButton
							description={
								typeof nextEpisode.seasonNumber === "number" && typeof nextEpisode.episodeNumber === "number"
									? m.player_next_episode_with_title({
											seasonNumber: nextEpisode.seasonNumber,
											episodeNumber: nextEpisode.episodeNumber,
											titleSuffix: nextEpisode.episodeTitle ? ` - ${nextEpisode.episodeTitle}` : "",
										})
									: m.player_next_episode()
							}
							className="flex"
							render={<button type="button" onClick={playNextEpisode} aria-label={m.player_next_episode()} />}
						>
							<SkipForward className="size-5" />
						</PlayerControlButton>
					)}

					{/* Volume group — a volume slider only makes sense with a cursor; on touch the system button remains */}
					<div
						className="group/volume hidden items-center gap-3 sm:flex"
						onWheel={(e) => {
							e.preventDefault();
							const delta = e.deltaY < 0 ? 0.05 : -0.05;
							let next = Math.max(0, Math.min(MAX_PLAYER_VOLUME, Math.round((volume + delta) * 100) / 100));
							if (Math.abs(next - 1) < 0.02) next = 1;

							if (next === 0) {
								actions.setMuted(true);
							} else {
								if (isMuted) actions.setMuted(false);

								actions.setVolume(next);
							}
						}}
					>
						<PlayerControlButton
							description={volumeDescription}
							render={
								<button type="button" onClick={() => actions.setMuted(!isMuted)} aria-label={volumeDescription} aria-pressed={isMuted} />
							}
						>
							<VolumeIcon className={cn("size-5", isBoosted && "text-warning")} />
						</PlayerControlButton>

						<div className="relative flex h-6 w-0 cursor-pointer items-center overflow-hidden transition-[width] duration-300 group-focus-within/volume:w-28 group-hover/volume:w-28">
							<div className="bg-foreground/30 relative h-1.25 w-full overflow-hidden rounded-sm">
								<div className="bg-foreground/40 pointer-events-none absolute inset-y-0 left-1/2 z-10 w-0.5 -translate-x-1/2" />
								<div
									className={cn("h-full rounded-sm transition-[width] duration-75", isBoosted ? "bg-warning" : "bg-primary")}
									style={{ width: `${((isMuted ? 0 : volume) / MAX_PLAYER_VOLUME) * 100}%` }}
								/>
							</div>
							<input
								type="range"
								min={0}
								max={MAX_PLAYER_VOLUME}
								step={0.01}
								value={isMuted ? 0 : volume}
								aria-label={m.player_volume_rounded({ volume: Math.round((isMuted ? 0 : volume) * 100) })}
								aria-valuemin={0}
								aria-valuemax={MAX_PLAYER_VOLUME}
								aria-valuenow={isMuted ? 0 : volume}
								aria-valuetext={isMuted ? m.player_muted_word() : m.player_volume_percent({ percent: Math.round(volume * 100) })}
								className="focus-visible:ring-primary absolute inset-0 size-full cursor-pointer appearance-none bg-transparent opacity-0 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:outline-none [&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:opacity-0 [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:opacity-0"
								onChange={(e) => {
									let val = Number(e.target.value);
									if (Math.abs(val - 1) < 0.04) val = 1;

									actions.setMuted(val === 0);
									actions.setVolume(val);
								}}
							/>
						</div>
					</div>
				</div>

				<div className="flex items-center gap-2 sm:gap-3">
					{children}

					{/* Picture-in-picture — unsupported in mobile browsers */}
					<div className="hidden sm:block">
						<PlayerControlButton
							description={m.player_picture_in_picture()}
							render={<button type="button" onClick={handlePip} aria-label={m.player_pip()} aria-pressed={isPiP} />}
						>
							<PictureInPicture2 className="size-5" />
						</PlayerControlButton>
					</div>

					<PlayerControlButton
						description={m.admin_logs_fullscreen()}
						render={<button type="button" onClick={handleFullscreen} aria-label={m.admin_logs_fullscreen()} aria-pressed={isFullscreen} />}
					>
						{isFullscreen ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
					</PlayerControlButton>
				</div>
			</div>
		</div>
	);
}
