import type { SmartPlaySuggestion } from "@reelvault/sdk";
import { cn } from "cn";
import {
	Cast,
	FastForward,
	type LucideIcon,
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
import { type ReactNode, useEffect, useEffectEvent, useRef, useSyncExternalStore } from "react";

import { detach, noopCleanup } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { useSeekStep } from "../hooks/use-player-local-preferences";
import { usePlayerActions, usePlayerCast, usePlayerNextEpisode, usePlayerStatus, usePlayerVolume } from "../player-context";
import { MAX_PLAYER_VOLUME } from "../utils/player-audio-boost";
import { supportsPictureInPicture, toggleFullscreen, togglePiP, togglePlayPause } from "../utils/player-utils";
import { PlayerChapterControls } from "./player-chapter-controls";
import { PlayerControlButton } from "./player-control-button";
import { PlayerProgressBar } from "./player-progress-bar";

function resolveVolumeIcon(isMuted: boolean, volume: number): LucideIcon {
	if (isMuted || volume === 0) return VolumeX;
	if (volume < 0.5) return Volume1;

	return Volume2;
}

function resolveVolumeDescription(isMuted: boolean, isBoosted: boolean, volume: number): string {
	if (isMuted) return m.player_unmute();
	if (isBoosted) return m.player_mute_boosted({ percent: Math.round(volume * 100) });

	return m.player_mute();
}

function nextEpisodeDescription(nextEpisode: SmartPlaySuggestion | null): string {
	if (typeof nextEpisode?.seasonNumber === "number" && typeof nextEpisode.episodeNumber === "number") {
		return m.player_next_episode_with_title({
			seasonNumber: nextEpisode.seasonNumber,
			episodeNumber: nextEpisode.episodeNumber,
			titleSuffix: nextEpisode.episodeTitle ? ` - ${nextEpisode.episodeTitle}` : "",
		});
	}

	return m.player_next_episode();
}

function nextVolumeFromWheel(volume: number, deltaY: number): number {
	const delta = deltaY < 0 ? 0.05 : -0.05;
	let next = Math.max(0, Math.min(MAX_PLAYER_VOLUME, Math.round((volume + delta) * 100) / 100));
	if (Math.abs(next - 1) < 0.02) next = 1;

	return next;
}

function normalizeSliderVolume(value: number): number {
	return Math.abs(value - 1) < 0.04 ? 1 : value;
}

/** Volume needs a cursor, so on touch the system button remains. */
function VolumeControl({
	volume,
	isMuted,
	isBoosted,
	VolumeIcon,
	description,
	onToggleMute,
	onWheel,
	onChange,
}: {
	volume: number;
	isMuted: boolean;
	isBoosted: boolean;
	VolumeIcon: LucideIcon;
	description: string;
	onToggleMute: () => void;
	onWheel: (event: WheelEvent) => void;
	onChange: (value: number) => void;
}) {
	const containerRef = useRef<HTMLDivElement>(null);
	const handleWheel = useEffectEvent((event: WheelEvent) => {
		onWheel(event);
	});
	useEffect(() => {
		const container = containerRef.current;
		if (!container) return noopCleanup;

		// React registers wheel listeners passively on the root, where
		// preventDefault() is ignored and the page scrolls while volume changes.
		container.addEventListener("wheel", handleWheel, { passive: false });

		return () => {
			container.removeEventListener("wheel", handleWheel);
		};
	}, []);

	return (
		<div ref={containerRef} className="group/volume hidden items-center gap-3 sm:flex">
			<PlayerControlButton
				description={description}
				ariaLabel={description}
				render={<button type="button" onClick={onToggleMute} aria-label={description} aria-pressed={isMuted} />}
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
					onChange={(e) => onChange(normalizeSliderVolume(Number(e.target.value)))}
				/>
			</div>
		</div>
	);
}

/** Hidden unless the Cast sender is ready and a device is reachable. */
function PlayerCastButton() {
	const cast = usePlayerCast();
	if (!cast.isAvailable) return null;

	return (
		<PlayerControlButton
			description={m.player_cast_button()}
			ariaLabel={m.player_cast_button()}
			render={<button type="button" onClick={() => cast.requestCast()} aria-label={m.player_cast_button()} />}
		>
			<Cast className="size-5" />
		</PlayerControlButton>
	);
}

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

	const isBoosted = volume > 1 && !isMuted;
	const isPiPSupported = supportsPictureInPicture();
	const volumeDescription = resolveVolumeDescription(isMuted, isBoosted, volume);

	const handleFullscreen = () => toggleFullscreen(actions.videoRef.current);

	const handlePip = () => {
		const video = actions.videoRef.current;
		if (video) togglePiP(video);
	};

	const handlePlay = () => {
		const video = actions.videoRef.current;
		if (video) actions.setUserPlayIntent(togglePlayPause(video));
	};

	const seekRelative = (delta: number) => {
		const video = actions.videoRef.current;
		if (!video) return;

		detach(() => actions.seek(actions.getAbsoluteTime(video.currentTime) + delta));
	};

	const handleVolumeWheel = (event: WheelEvent) => {
		event.preventDefault();
		const next = nextVolumeFromWheel(volume, event.deltaY);
		if (next === 0) {
			actions.setMuted(true);

			return;
		}

		if (isMuted) actions.setMuted(false);
		actions.setVolume(next);
	};

	const handleVolumeChange = (value: number) => {
		actions.setMuted(value === 0);
		actions.setVolume(value);
	};

	return (
		<div className="flex w-full flex-col gap-1">
			<PlayerProgressBar />

			<div className="flex w-full flex-wrap items-center justify-between gap-y-2">
				<div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
					<PlayerControlButton
						description={isPaused ? m.player_play_action() : m.player_pause_action()}
						ariaLabel={isPaused ? m.player_play_action() : m.player_pause_action()}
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
						ariaLabel={m.player_seek_back_seconds({ seconds: seekStep })}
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
						ariaLabel={m.player_seek_forward_seconds({ seconds: seekStep })}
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
							description={nextEpisodeDescription(nextEpisode)}
							ariaLabel={m.player_next_episode()}
							className="flex"
							render={<button type="button" onClick={playNextEpisode} aria-label={m.player_next_episode()} />}
						>
							<SkipForward className="size-5" />
						</PlayerControlButton>
					)}

					<VolumeControl
						volume={volume}
						isMuted={isMuted}
						isBoosted={isBoosted}
						VolumeIcon={resolveVolumeIcon(isMuted, volume)}
						description={volumeDescription}
						onToggleMute={() => actions.setMuted(!isMuted)}
						onWheel={handleVolumeWheel}
						onChange={handleVolumeChange}
					/>
				</div>

				<div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
					{children}

					<PlayerCastButton />

					{/* Picture-in-picture — only when the browser exposes the standard API */}
					{isPiPSupported && (
						<div className="hidden sm:block">
							<PlayerControlButton
								description={m.player_picture_in_picture()}
								ariaLabel={m.player_pip()}
								render={<button type="button" onClick={handlePip} aria-label={m.player_pip()} aria-pressed={isPiP} />}
							>
								<PictureInPicture2 className="size-5" />
							</PlayerControlButton>
						</div>
					)}

					<PlayerControlButton
						description={m.admin_logs_fullscreen()}
						ariaLabel={m.admin_logs_fullscreen()}
						render={<button type="button" onClick={handleFullscreen} aria-label={m.admin_logs_fullscreen()} aria-pressed={isFullscreen} />}
					>
						{isFullscreen ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
					</PlayerControlButton>
				</div>
			</div>
		</div>
	);
}
