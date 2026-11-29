import type { RefObject } from "react";
import { useEffect, useRef } from "react";
import { noopCleanup } from "@/lib/detach";
import { setPlayerPaletteCommands } from "@/utils/player-command-bridge";
import { isBitmapSubtitle } from "../utils/player.types";
import { togglePlayPause } from "../utils/player-utils";

interface BridgeActions {
	videoRef: RefObject<HTMLVideoElement | null>;
	userPlayIntentRef: RefObject<boolean>;
}

interface BridgeSubtitles {
	subtitles: ReadonlyArray<{ id: string; format?: string | null }>;
	selectedSubtitleId: string | undefined;
	setSelectedSubtitleId: (id: string | undefined) => void;
}

/**
 * Exposes the open player's own controls to the command palette. Registration
 * changes only with `enabled`; an effect keeps the ref on the latest state without
 * touching the controller's render or effect timing.
 */
export function usePlayerCommandBridge(actions: BridgeActions, subtitles: BridgeSubtitles, enabled: boolean): void {
	const latest = useRef({ actions, subtitles });

	useEffect(() => {
		latest.current = { actions, subtitles };
	});

	useEffect(() => {
		if (!enabled) {
			setPlayerPaletteCommands(null);

			return noopCleanup;
		}

		setPlayerPaletteCommands({
			togglePlayback: () => {
				const { actions: current } = latest.current;
				const video = current.videoRef.current;
				if (video) current.userPlayIntentRef.current = togglePlayPause(video);
			},
			toggleSubtitles: () => {
				const { subtitles: current } = latest.current;
				if (current.selectedSubtitleId) {
					current.setSelectedSubtitleId(undefined);
				} else {
					const first = current.subtitles.find((subtitle) => !isBitmapSubtitle(subtitle.format));
					if (first) current.setSelectedSubtitleId(first.id);
				}
			},
			get hasSubtitles() {
				return latest.current.subtitles.subtitles.some((subtitle) => !isBitmapSubtitle(subtitle.format));
			},
		});

		return () => setPlayerPaletteCommands(null);
	}, [enabled]);
}
