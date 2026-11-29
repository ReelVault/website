import type { SeasonWithEpisodes } from "@reelvault/sdk/common";
import { useEffect } from "react";
import { usePlaybackMutations } from "@/client/hooks/use-me-playback";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { getDefaultEpisodeFileId, lastWatchedEpisodeIndex } from "./details-episode-utils";

/** Marks one season's files through its last watched / in-progress episode. */
export function SeasonWatchedUpToHere({
	metadataId,
	episodes,
	playback,
	shortcutEnabled,
}: {
	metadataId: string;
	episodes: SeasonWithEpisodes["episodes"];
	playback?: {
		episodes?: Record<string, { status?: string; progress?: { position?: number; duration?: number } | null }>;
	};
	/** Only the visible/selected season owns the page-wide `w` shortcut. */
	shortcutEnabled: boolean;
}) {
	const { setWatchState, isSettingWatchState } = usePlaybackMutations(metadataId);
	const upToIndex = lastWatchedEpisodeIndex(episodes, playback);
	const upToFileIds = episodes.slice(0, upToIndex + 1).flatMap((episode) => {
		const fileId = getDefaultEpisodeFileId(episode);

		return fileId ? [fileId] : [];
	});
	const boundaryNumber = episodes[upToIndex]?.episodeNumber;
	const upToFileKey = upToFileIds.join(",");
	const markUpToHere = () => {
		if (upToFileIds.length === 0 || isSettingWatchState) return;

		detach(setWatchState({ mediaFileIds: upToFileIds, watched: true }));
	};

	// `w` is free in the player shortcuts, and this component only lives on the
	// details page. Inputs and open dialogs/menus own the key while they have focus.
	useEffect(() => {
		if (!shortcutEnabled || upToFileKey === "" || isSettingWatchState) {
			return () => {
				// No listener was registered while the shortcut is unavailable.
			};
		}

		const shortcutAction = () => {
			detach(setWatchState({ mediaFileIds: upToFileKey.split(","), watched: true }));
		};
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() !== "w" || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;

			const target = event.target;
			if (target instanceof HTMLElement) {
				if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;
				if (target.closest('[role="dialog"]') || target.closest('[role="menu"]') || target.closest('[role="listbox"]')) return;
			}
			if (document.querySelector('[role="dialog"][data-state="open"]')) return;

			event.preventDefault();
			shortcutAction();
		};

		window.addEventListener("keydown", handleKeyDown);

		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [upToFileKey, isSettingWatchState, setWatchState, shortcutEnabled]);

	return (
		<Button
			type="button"
			variant="outline"
			size="sm"
			disabled={isSettingWatchState || upToFileIds.length === 0}
			title={m.web_mark_season_up_to_here_hint()}
			onClick={markUpToHere}
		>
			{boundaryNumber === undefined ? m.web_mark_season_up_to_here_unplayed() : m.web_mark_season_up_to_here({ episode: boundaryNumber })}
		</Button>
	);
}
