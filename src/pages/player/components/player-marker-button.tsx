import type { MediaMarker } from "@reelvault/sdk";
import { cn } from "cn";
import { FastForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { usePlayerInfo, usePlayerMarkers, usePlayerNextEpisode, usePlayerStatus, usePlayerTime } from "../player-context";

/** A skip while the stream is stalled or failed would jump into the same stall. */
function isSkippableMarker(
	marker: MediaMarker | null,
	canPlay: boolean,
	isBuffering: boolean,
	playerError: boolean,
): marker is MediaMarker {
	return Boolean(
		marker && marker.type !== "highlight" && marker.startSeconds !== marker.endSeconds && canPlay && !isBuffering && !playerError,
	);
}

function isNextEpisodeOverlayDue(
	hasNextEpisode: boolean,
	isDismissed: boolean,
	remainingTime: number,
	currentTime: number,
	duration: number,
) {
	return hasNextEpisode && !isDismissed && (remainingTime <= 30 || currentTime >= duration) && currentTime > 10;
}

function skipLabel(marker: MediaMarker): string {
	if (marker.type === "intro") return m.player_skip_intro();
	if (marker.type === "credits") return m.player_skip_credits();
	if (marker.type === "recap") return m.player_skip_summary();
	if (marker.label) return m.player_pomin_label({ label: marker.label });

	return m.player_skip();
}

export function PlayerMarkerButton() {
	const { activeMarker, skipActiveMarker } = usePlayerMarkers();
	const { nextEpisode, isNextEpisodeDismissed } = usePlayerNextEpisode();
	const { currentTime } = usePlayerTime();
	const { canPlay, isBuffering, playerError } = usePlayerStatus();
	const info = usePlayerInfo();

	if (!isSkippableMarker(activeMarker, canPlay, isBuffering, playerError)) return null;

	const remainingTime = info.duration ? info.duration - currentTime : Number.POSITIVE_INFINITY;
	const isNextEpisodeOverlayShowing = isNextEpisodeOverlayDue(
		Boolean(nextEpisode),
		isNextEpisodeDismissed,
		remainingTime,
		currentTime,
		info.duration,
	);
	const label = skipLabel(activeMarker);

	return (
		<div
			className={cn(
				"fade-in slide-in-from-bottom-2 animate-in absolute right-3 z-30 transition-[opacity] duration-200 sm:right-8",
				isNextEpisodeOverlayShowing ? "bottom-64" : "bottom-28 sm:bottom-24",
			)}
		>
			<Button shape="pill" variant="outline" onClick={skipActiveMarker} size="lg" aria-label={label}>
				<FastForward className="text-primary size-4" aria-hidden="true" />
				<span>{label}</span>
			</Button>
		</div>
	);
}
