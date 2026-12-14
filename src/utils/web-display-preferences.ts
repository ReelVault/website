import { IMAGE_SUPPORTED_WIDTHS } from "@reelvault/sdk/common/images";
import { createStorageChannel } from "./storage-preferences";

const BLUR_STORAGE_KEY = "reelvault:web:blurBackdrops";
const WIDTH_STORAGE_KEY = "reelvault:web:imageWidthLimit";

// The largest width the server stores for backdrops (1920). A lower default caps
// full-width backdrops below the screen width, so they look soft at 1x and 2x.
export const DEFAULT_IMAGE_WIDTH_LIMIT = 1920;

const channel = createStorageChannel((key) => key === BLUR_STORAGE_KEY || key === WIDTH_STORAGE_KEY);

export function subscribeWebDisplayPreferences(listener: () => void): () => void {
	return channel.subscribe(listener);
}

/** No server preference exists for these display-only choices, so they stay local. */
export function getBackdropBlur(): boolean {
	return channel.read(BLUR_STORAGE_KEY) === "true";
}

export function setBackdropBlur(enabled: boolean): void {
	channel.write(BLUR_STORAGE_KEY, String(enabled));
	channel.emit();
}

let cachedWidthRaw: string | null | undefined;
let cachedWidthLimit = DEFAULT_IMAGE_WIDTH_LIMIT;

export function getImageWidthLimit(): number {
	const raw = channel.read(WIDTH_STORAGE_KEY);
	// snapImageWidth asks for this several times per rendered image; the stored
	// string is the cache key, so any change (setter or another tab) is seen.
	if (raw === cachedWidthRaw) return cachedWidthLimit;

	cachedWidthRaw = raw;
	const stored = Number.parseInt(raw ?? "", 10);
	cachedWidthLimit = IMAGE_SUPPORTED_WIDTHS.find((width) => width === stored) ?? DEFAULT_IMAGE_WIDTH_LIMIT;

	return cachedWidthLimit;
}

/** Back to the defaults (backdrops unblurred, full image width). */
export function resetWebDisplayPreferences(): void {
	channel.write(BLUR_STORAGE_KEY, null);
	channel.write(WIDTH_STORAGE_KEY, null);
	channel.emit();
}

export function setImageWidthLimit(width: number): void {
	const supported = IMAGE_SUPPORTED_WIDTHS.find((candidate) => candidate === width);
	if (supported === undefined) return;

	channel.write(WIDTH_STORAGE_KEY, String(supported));
	channel.emit();
}
