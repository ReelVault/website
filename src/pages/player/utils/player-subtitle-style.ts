import type { CSSProperties } from "react";

import type { SubtitleFont, SubtitleOutline } from "./player-preferences.storage";
import type { SubtitleSize } from "./player.types";

/** Existing UI font tokens; the fallback class for non-LTR scripts still wins on those cues. */
export const SUBTITLE_FONT_CLASSES: Record<SubtitleFont, string> = {
	sans: "font-sans",
	heading: "font-heading",
	mono: "font-mono",
};

export const SUBTITLE_OUTLINE_CLASSES: Record<SubtitleOutline, string> = {
	on: "subtitle-outline-on",
	off: "subtitle-outline-off",
};

/** Base cue size as a percentage of the video area height (container query units). */
const SUBTITLE_SIZE_BASES: Record<SubtitleSize, string> = {
	small: "3cqh",
	normal: "3.8cqh",
	large: "4.6cqh",
	"extra-large": "5.4cqh",
};

export function subtitleFontSize(size: SubtitleSize): string {
	return `calc(${SUBTITLE_SIZE_BASES[size]} * var(--rv-subtitle-size-scale, 1))`;
}

/** Custom properties are typed as a CSSProperties intersection so React can set them directly. */
export type SubtitleOverlayStyle = CSSProperties & Record<`--${string}`, string | number>;

export function subtitleOverlayStyle(scalePercent: number): SubtitleOverlayStyle {
	return {
		containerType: "size",
		"--rv-subtitle-size-scale": scalePercent / 100,
	};
}
