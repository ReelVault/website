import type { AspectMode } from "./player-preferences.storage";

/**
 * CSS-only aspect modes. `fit` is the default and never crops; cropping and
 * stretching only happen after an explicit choice. The HLS/media lifecycle is
 * untouched — only the <video> element's classes change.
 */
export const ASPECT_MODE_CLASSES: Record<AspectMode, string> = {
	fit: "object-contain",
	fill: "object-cover",
	stretch: "object-fill",
	zoom: "object-cover scale-150",
};

export function aspectModeClass(mode: AspectMode): string {
	return ASPECT_MODE_CLASSES[mode];
}
