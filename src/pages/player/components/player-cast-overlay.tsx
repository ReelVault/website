import { ArrowLeft, Cast, Pause, Play } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { usePlayerCast, usePlayerInfo, usePlayerStatus, usePlayerTime } from "../player-context";
import { useSleepTimer } from "../utils/player-sleep-timer";
import { formatTime } from "../utils/player-utils";
import { PlayerControlButton } from "./player-control-button";
import { useLeavePlayer } from "./player-header";

/**
 * Replaces the video surface while the TV plays. It covers the local chrome, so
 * the only transport is the TV's: play/pause, seek and stop route through the
 * cast controller.
 */
export function PlayerCastOverlay() {
	const cast = usePlayerCast();
	const info = usePlayerInfo();
	const { isPaused } = usePlayerStatus();
	const { currentTime } = usePlayerTime();
	const sleepTimer = useSleepTimer();
	const leavePlayer = useLeavePlayer();
	// The slider shows the drag position until release; the TV seeks once on release.
	const [draftTime, setDraftTime] = useState<number | null>(null);

	const starting = cast.phase === "starting";
	const duration = Math.max(info.duration, 1);
	const shownTime = draftTime ?? currentTime;
	const deviceName = cast.deviceName ?? m.player_cast_unknown_device();
	const playPauseLabel = isPaused ? m.player_play_action() : m.player_pause_action();

	const commitDraft = () => {
		if (draftTime !== null) cast.seekRemote(draftTime);
		setDraftTime(null);
	};

	return (
		<section
			aria-label={m.player_cast_casting_to({ device: deviceName })}
			className="bg-background absolute inset-0 z-30 flex flex-col items-center justify-between px-6 py-6 text-center sm:px-12"
		>
			<div className="flex w-full items-center justify-start">
				<PlayerControlButton
					description={m.player_back_to_previous_page()}
					ariaLabel={m.player_back_to_previous_page()}
					render={<button type="button" onClick={() => detach(leavePlayer)} aria-label={m.player_back_to_previous_page()} />}
				>
					<ArrowLeft className="size-5" aria-hidden="true" />
				</PlayerControlButton>
			</div>

			<div className="flex w-full max-w-xl flex-col items-center gap-6">
				<Cast className="text-primary size-12" aria-hidden="true" />

				<div className="flex flex-col gap-1">
					<h2 className="text-foreground text-xl font-semibold">
						{starting ? m.player_cast_starting() : m.player_cast_casting_to({ device: deviceName })}
					</h2>
					<p className="text-muted-foreground line-clamp-1 text-sm">{info.title}</p>
				</div>

				<PlayerControlButton
					description={playPauseLabel}
					ariaLabel={playPauseLabel}
					variant="primary"
					render={
						<button type="button" onClick={cast.togglePlayback} disabled={starting} aria-label={playPauseLabel} aria-pressed={!isPaused} />
					}
				>
					{isPaused ? <Play className="ml-0.5 size-5 fill-current" /> : <Pause className="size-5 fill-current" />}
				</PlayerControlButton>

				<div className="flex w-full items-center gap-3">
					<span className="text-muted-foreground font-mono text-xs tabular-nums">{formatTime(shownTime, info.duration)}</span>
					<input
						type="range"
						min={0}
						max={duration}
						step={1}
						value={Math.min(shownTime, duration)}
						disabled={starting}
						aria-label={m.player_cast_seek()}
						aria-valuetext={formatTime(shownTime, info.duration)}
						className="accent-primary focus-visible:ring-primary min-w-0 flex-1 cursor-pointer focus-visible:ring-2 focus-visible:outline-none"
						onChange={(event) => setDraftTime(Number(event.target.value))}
						onPointerUp={commitDraft}
						onKeyUp={commitDraft}
					/>
					<span className="text-muted-foreground font-mono text-xs tabular-nums">{formatTime(info.duration, info.duration)}</span>
				</div>

				{sleepTimer.kind === "episode" && <p className="text-muted-foreground text-xs">{m.player_sleep_timer_episode_cast_notice()}</p>}

				<p className="text-muted-foreground text-xs">{m.player_cast_hint()}</p>
			</div>

			<Button type="button" variant="outline" onClick={cast.stopCasting}>
				{m.player_cast_stop()}
			</Button>
		</section>
	);
}
