import { useEffect } from "react";

import { noopCleanup } from "@/lib/detach";

import { usePlayerActions, usePlayerCast } from "../player-context";
import { getRemoteCast } from "../utils/cast-sender";
import { setSleepTimer, useSleepTimer } from "../utils/player-sleep-timer";

/**
 * Headless: pauses playback when a minute-based sleep timer expires and clears
 * the timer when the player closes. While casting the local element is held
 * paused and the receiver plays, so expiry pauses the remote player instead
 * (only when it is actually playing). The cast phase is an effect dependency
 * so the timeout callback reads the phase at expiry, not at arm time; the
 * remaining time is recomputed from `endsAt`, so re-arming keeps the deadline.
 */
export function PlayerSleepTimerController() {
	const { videoRef, setUserPlayIntent } = usePlayerActions();
	const cast = usePlayerCast();
	const sleepTimer = useSleepTimer();
	const castPhase = cast.phase;

	useEffect(() => {
		if (sleepTimer.kind !== "timer") return noopCleanup;

		const timeout = setTimeout(
			() => {
				setUserPlayIntent(false);
				videoRef.current?.pause();
				if (castPhase !== "idle") {
					const remote = getRemoteCast();
					if (remote && !remote.player.isPaused) remote.controller.playOrPause();
				}
				setSleepTimer({ kind: "off" });
			},
			Math.max(0, sleepTimer.endsAt - Date.now()),
		);

		return () => clearTimeout(timeout);
	}, [sleepTimer, videoRef, setUserPlayIntent, castPhase]);

	return null;
}
