import { IMAGE_SUPPORTED_WIDTHS } from "@reelvault/sdk/common/images";
import { createStoredPreference } from "./storage-preferences";

const BLUR_STORAGE_KEY = "reelvault:web:blurBackdrops";
const WIDTH_STORAGE_KEY = "reelvault:web:imageWidthLimit";

// The largest width the server stores for backdrops (1920). A lower default caps
// full-width backdrops below the screen width, so they look soft at 1x and 2x.
export const DEFAULT_IMAGE_WIDTH_LIMIT = 1920;

/** No server preference exists for these display-only choices, so they stay local. */
export const backdropBlurPreference = createStoredPreference<boolean>({
	key: BLUR_STORAGE_KEY,
	parse: (raw) => raw === "true",
	serialize: (enabled) => String(enabled),
	defaultValue: false,
});

export const imageWidthLimitPreference = createStoredPreference<number>({
	key: WIDTH_STORAGE_KEY,
	parse: (raw) => {
		const stored = Number.parseInt(raw ?? "", 10);

		return IMAGE_SUPPORTED_WIDTHS.find((width) => width === stored) ?? DEFAULT_IMAGE_WIDTH_LIMIT;
	},
	serialize: (width) => String(width),
	defaultValue: DEFAULT_IMAGE_WIDTH_LIMIT,
});

export function subscribeWebDisplayPreferences(listener: () => void): () => void {
	const unsubscribeBlur = backdropBlurPreference.subscribe(listener);
	const unsubscribeWidth = imageWidthLimitPreference.subscribe(listener);

	return () => {
		unsubscribeBlur();
		unsubscribeWidth();
	};
}

/** No server preference exists for these display-only choices, so they stay local. */
export function getBackdropBlur(): boolean {
	return backdropBlurPreference.get();
}

export function setBackdropBlur(enabled: boolean): void {
	backdropBlurPreference.set(enabled);
}

export function getImageWidthLimit(): number {
	// snapImageWidth asks for this several times per rendered image; the
	// factory cache parses only when the stored string changes.
	return imageWidthLimitPreference.get();
}

/** Back to the defaults (backdrops unblurred, full image width). */
export function resetWebDisplayPreferences(): void {
	backdropBlurPreference.reset();
	imageWidthLimitPreference.reset();
}

export function setImageWidthLimit(width: number): void {
	const supported = IMAGE_SUPPORTED_WIDTHS.find((candidate) => candidate === width);
	if (supported === undefined) return;

	imageWidthLimitPreference.set(supported);
}
