import { IMAGE_SUPPORTED_WIDTHS } from "@reelvault/sdk/common/images";

const BLUR_STORAGE_KEY = "reelvault:web:blurBackdrops";
const WIDTH_STORAGE_KEY = "reelvault:web:imageWidthLimit";

// The largest width the server stores for backdrops (1920). A lower default caps
// full-width backdrops below the screen width, so they look soft at 1x and 2x.
export const DEFAULT_IMAGE_WIDTH_LIMIT = 1920;

const listeners = new Set<() => void>();
let storageBound = false;

function readStored(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function writeStored(key: string, value: string): void {
	try {
		localStorage.setItem(key, value);
	} catch {
		// Browser storage is best-effort (private mode / disabled storage).
	}
}

function emit(): void {
	for (const listener of listeners) listener();
}

function bindStorageEvents(): void {
	if (storageBound || typeof window === "undefined") return;
	storageBound = true;
	window.addEventListener("storage", (event) => {
		if (event.key === BLUR_STORAGE_KEY || event.key === WIDTH_STORAGE_KEY) emit();
	});
}

export function subscribeWebDisplayPreferences(listener: () => void): () => void {
	listeners.add(listener);
	bindStorageEvents();

	return () => {
		listeners.delete(listener);
	};
}

/** No server preference exists for these display-only choices, so they stay local. */
export function getBackdropBlur(): boolean {
	return readStored(BLUR_STORAGE_KEY) === "true";
}

export function setBackdropBlur(enabled: boolean): void {
	writeStored(BLUR_STORAGE_KEY, String(enabled));
	emit();
}

export function getImageWidthLimit(): number {
	const stored = Number.parseInt(readStored(WIDTH_STORAGE_KEY) ?? "", 10);

	return IMAGE_SUPPORTED_WIDTHS.find((width) => width === stored) ?? DEFAULT_IMAGE_WIDTH_LIMIT;
}

export function setImageWidthLimit(width: number): void {
	const supported = IMAGE_SUPPORTED_WIDTHS.find((candidate) => candidate === width);
	if (supported === undefined) return;

	writeStored(WIDTH_STORAGE_KEY, String(supported));
	emit();
}
