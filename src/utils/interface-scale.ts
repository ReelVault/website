export const UI_SCALES = [90, 100, 110, 125] as const;
export type UiScale = (typeof UI_SCALES)[number];

export const DEFAULT_UI_SCALE: UiScale = 100;
const STORAGE_PREFIX = "reelvault:ui:scale";

const listeners = new Set<() => void>();

function readStored(profileId: string): string | null {
	if (profileId === "") return null;

	try {
		return localStorage.getItem(`${STORAGE_PREFIX}:${profileId}`);
	} catch {
		return null;
	}
}

function writeStored(profileId: string, value: string): void {
	try {
		localStorage.setItem(`${STORAGE_PREFIX}:${profileId}`, value);
	} catch {
		// Storage is best-effort (private mode / disabled storage).
	}
}

function removeStored(profileId: string): void {
	if (profileId === "") return;

	try {
		localStorage.removeItem(`${STORAGE_PREFIX}:${profileId}`);
	} catch {
		// Storage is best-effort (private mode / disabled storage).
	}
}

/** No server preference exists for the interface scale, so it stays local per profile. */
export function getUiScale(profileId: string | undefined): UiScale {
	const stored = Number.parseInt(readStored(profileId ?? "") ?? "", 10);

	return UI_SCALES.find((scale) => scale === stored) ?? DEFAULT_UI_SCALE;
}

export function setUiScale(profileId: string, scale: UiScale): void {
	if (!UI_SCALES.includes(scale)) return;

	writeStored(profileId, String(scale));
	for (const listener of listeners) listener();
}

/** Back to the default scale (100%). */
export function resetUiScale(profileId: string): void {
	removeStored(profileId);
	for (const listener of listeners) listener();
}

/** Applies the preference through the root CSS variable consumed by the document font-size. */
export function applyUiScale(scale: UiScale, root: HTMLElement = document.documentElement): void {
	root.style.setProperty("--ui-scale", String(scale / 100));
}

export function subscribeUiScale(listener: () => void): () => void {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
}
