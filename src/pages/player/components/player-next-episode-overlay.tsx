import type { UpNextEntry } from "@reelvault/sdk/client";
import { useLocation, useNavigate, useSearch } from "@tanstack/react-router";
import { Play, X } from "lucide-react";
import { useEffect, useRef } from "react";

import { useUpNext } from "@/client/hooks/use-episode-navigation";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatEpisodeLabel, playableMediaFileId, resumePlaySearch } from "@/utils/episode-play-navigation";

import { usePlayerActions, usePlayerInfo, usePlayerNextEpisode, usePlayerStatus, usePlayerTime } from "../player-context";
import {
	getNextEpisodeLabel,
	getNextEpisodeSubLabel,
	isNextEpisodeOverlayVisible,
	isNextEpisodeOverlayWindowOpen,
	NEXT_EPISODE_OVERLAY_WINDOW_SECONDS,
} from "../utils/player-next-episode";
import { useSleepTimer } from "../utils/player-sleep-timer";
import { UP_NEXT_LIMIT, upNextReasonLabel } from "../utils/player-up-next";
import { PlayerEpisodeNeighbors } from "./player-episode-neighbors";

/** The queue section renders from cached rows or a successful read; a failed refetch keeps the cached rows, a failed cold read hides the section. */
function shouldShowUpNextQueue(query: ReturnType<typeof useUpNext>, upNext: UpNextEntry[]): boolean {
	return query.data !== undefined && (query.isSuccess || upNext.length > 0);
}

export function PlayerNextEpisodeOverlay() {
	const { nextEpisode, playNextEpisode, isNextEpisodeDismissed, setIsNextEpisodeDismissed, autoplay } = usePlayerNextEpisode();
	const { currentTime } = usePlayerTime();
	const info = usePlayerInfo();
	const actions = usePlayerActions();
	const navigate = useNavigate();
	const isOnPlayerRoute = useLocation({ select: (location) => location.pathname.startsWith("/player") });
	const search = useSearch({ from: "/player/$id" });
	const { canPlay, playerError } = usePlayerStatus();
	const autoPlayTriggeredRef = useRef(false);
	const upNextQuery = useUpNext(info.metadataId, UP_NEXT_LIMIT, { enabled: Boolean(info.metadataId) });
	const upNext = upNextQuery.data?.data ?? [];

	// Reset dismissed state whenever the media file or next episode changes
	const lastResetKeyRef = useRef<string | null>(null);
	useEffect(() => {
		const key = `${info.mediaFileId}:${nextEpisode?.mediaFileId ?? ""}`;
		if (lastResetKeyRef.current === key) return;

		lastResetKeyRef.current = key;
		setIsNextEpisodeDismissed(false);
		autoPlayTriggeredRef.current = false;
	}, [info.mediaFileId, nextEpisode?.mediaFileId, setIsNextEpisodeDismissed]);

	const sleepTimer = useSleepTimer();
	const isAutoplay = autoplay && sleepTimer.kind !== "episode";
	const duration = info.duration;
	const remainingTime = duration > 0 ? duration - currentTime : Number.POSITIVE_INFINITY;
	// Automatically show inside the shared near-end window, once a valid duration is known.
	const shouldShow = duration > 0 && isNextEpisodeOverlayWindowOpen(currentTime, duration);

	// Auto-advance when countdown reaches 0 and autoplay is on
	useEffect(() => {
		if (!(shouldShow && isAutoplay) || isNextEpisodeDismissed || autoPlayTriggeredRef.current) return;

		if (!isOnPlayerRoute) return;

		if (remainingTime <= 0 || currentTime >= duration) {
			autoPlayTriggeredRef.current = true;
			playNextEpisode();
		}
	}, [shouldShow, isAutoplay, isNextEpisodeDismissed, remainingTime, currentTime, duration, playNextEpisode, isOnPlayerRoute]);

	const playQueueEpisode = (episode: UpNextEntry) => {
		const targetMediaFileId = playableMediaFileId(episode);
		if (!targetMediaFileId) return;

		actions.setUserPlayIntent(true);
		detach(() => actions.syncPlaybackProgress(true));
		detach(() =>
			navigate({
				to: "/player/$id",
				params: { id: targetMediaFileId },
				search: {
					...resumePlaySearch(episode.resumePositionSeconds),
					...(search.collection ? { collection: true, collectionId: search.collectionId } : {}),
				},
				replace: true,
			}),
		);
	};

	if (
		!isNextEpisodeOverlayVisible({
			nextEpisode,
			hasUpNext: upNext.length > 0,
			canPlay,
			playerError,
			isDismissed: isNextEpisodeDismissed,
			shouldShow,
		})
	)
		return null;

	const episodeTitle = getNextEpisodeLabel(nextEpisode);
	const seriesLabel = getNextEpisodeSubLabel(nextEpisode);

	return (
		<div
			role="status"
			aria-live="polite"
			className="fade-in slide-in-from-bottom-4 animate-in pointer-events-auto absolute right-3 bottom-28 z-30 max-w-sm duration-300 sm:right-8 sm:bottom-24"
		>
			<div className="border-border/80 bg-background/90 flex flex-col gap-3 rounded-2xl border p-4 shadow-2xl">
				<div className="flex items-center justify-between gap-2">
					<span className="text-primary text-[0.625rem] font-black tracking-wider uppercase">{m.player_next_episode()}</span>
					<button
						type="button"
						onClick={() => setIsNextEpisodeDismissed(true)}
						className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-primary rounded-full p-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
						aria-label={m.player_close_notification()}
					>
						<X className="size-4" />
					</button>
				</div>

				<div className="flex flex-col gap-0.5">
					{episodeTitle && <p className="text-foreground line-clamp-1 text-sm font-semibold">{episodeTitle}</p>}
					{seriesLabel && <p className="text-muted-foreground line-clamp-1 text-xs">{seriesLabel}</p>}
					{isAutoplay && remainingTime > 0 && remainingTime <= NEXT_EPISODE_OVERLAY_WINDOW_SECONDS && (
						<p className="text-muted-foreground text-xs">{m.player_autoplay_countdown({ seconds: Math.ceil(remainingTime) })}</p>
					)}
				</div>

				{nextEpisode?.mediaFileId && (
					<Button type="button" onClick={playNextEpisode} size="lg" className="w-full">
						<Play className="size-3.5 fill-current" />
						{m.player_play_next()}
					</Button>
				)}

				{shouldShowUpNextQueue(upNextQuery, upNext) && (
					<div className="border-border/60 flex flex-col gap-1 border-t pt-2">
						<span className="text-primary text-[0.625rem] font-black tracking-wider uppercase">{m.player_up_next_queue()}</span>
						{upNext.length === 0 ? (
							<p className="text-muted-foreground text-xs" data-testid="up-next-empty">
								{m.player_up_next_empty()}
							</p>
						) : (
							upNext.map((episode) => {
								const targetMediaFileId = playableMediaFileId(episode);
								const label = formatEpisodeLabel(episode);

								return (
									<button
										key={episode.episodeId}
										type="button"
										disabled={!targetMediaFileId}
										onClick={() => playQueueEpisode(episode)}
										className="hover:bg-accent focus-visible:ring-primary flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
										aria-label={`${label} — ${episode.available ? upNextReasonLabel(episode.reason) : m.player_up_next_unavailable()}`}
									>
										<span className="text-foreground line-clamp-1 text-xs font-medium">{label}</span>
										<span className="text-muted-foreground shrink-0 text-[0.625rem] uppercase">
											{episode.available ? upNextReasonLabel(episode.reason) : m.player_up_next_unavailable()}
										</span>
									</button>
								);
							})
						)}
					</div>
				)}

				<PlayerEpisodeNeighbors />
			</div>
		</div>
	);
}
