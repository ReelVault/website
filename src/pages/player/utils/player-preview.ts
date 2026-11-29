import type { TrickplayFrame } from "../hooks/use-player-trickplay";

export type PreviewMode = "filmstrip" | "single" | "prefetch" | "pause";

export const PREVIEW_MODES: readonly PreviewMode[] = ["filmstrip", "single", "prefetch", "pause"];
export const DEFAULT_PREVIEW_MODE: PreviewMode = "filmstrip";
/** A hover prefetches at most this many distinct sprites, no matter how many pixels the pointer crosses. */
export const MAX_PREFETCH_FRAMES = 3;

/** Two pointer positions inside the same cue share one sprite frame — and one request. */
export function previewFrameKey(frame: TrickplayFrame): string | null {
	if (!(frame.found && frame.url)) return null;

	return `${frame.url}#xywh=${frame.x ?? 0},${frame.y ?? 0},${frame.width ?? 160},${frame.height ?? 90}`;
}

/** Single-frame mode keeps the first frame of a hover; other modes advance only on cue changes. */
export function shouldUpdatePreview(mode: PreviewMode, previousKey: string | null, nextKey: string | null): boolean {
	if (nextKey === null) return false;
	if (mode === "single") return previousKey === null;

	return previousKey !== nextKey;
}

export function prefetchUrls(frames: TrickplayFrame[]): string[] {
	const urls = new Set<string>();
	for (const frame of frames) {
		if (frame.found && frame.url) urls.add(frame.url);
		if (urls.size >= MAX_PREFETCH_FRAMES) break;
	}

	return [...urls];
}
