import type { RefObject } from "react";
import { useEffect, useRef } from "react";

import { noopCleanup } from "@/lib/detach";
import { type PlayerPaletteCommands, setPlayerPaletteCommands } from "@/utils/player-command-bridge";

import { togglePlayPause } from "../utils/player-utils";
import { isBitmapSubtitle } from "../utils/player.types";

interface BridgeActions {
	videoRef: RefObject<HTMLVideoElement | null>;
	userPlayIntentRef: RefObject<boolean>;
}

interface BridgeSubtitles {
	subtitles: ReadonlyArray<{ id: string; format?: string | null }>;
	selectedSubtitleId: string | undefined;
	setSelectedSubtitleId: (id: string | undefined) => void;
}

interface LatestBridge {
	current: { actions: BridgeActions; subtitles: BridgeSubtitles };
}

// Built outside the hook so the compiler never sees an object-literal getter.
// The property stays live: the palette reads it during its own render.
function createPaletteCommands(latest: LatestBridge): PlayerPaletteCommands {
	const commands: PlayerPaletteCommands = {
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
		hasSubtitles: false,
	};
	Object.defineProperty(commands, "hasSubtitles", {
		enumerable: true,
		get: () => latest.current.subtitles.subtitles.some((subtitle) => !isBitmapSubtitle(subtitle.format)),
	});

	return commands;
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

		setPlayerPaletteCommands(createPaletteCommands(latest));

		return () => setPlayerPaletteCommands(null);
	}, [enabled]);
}
