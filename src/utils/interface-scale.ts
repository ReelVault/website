import { createStoredPreference } from "./storage-preferences";

export const UI_SCALES = [90, 100, 110, 125] as const;
export type UiScale = (typeof UI_SCALES)[number];

export const DEFAULT_UI_SCALE: UiScale = 100;

/** No server preference exists for the interface scale, so it stays local per profile. */
export const uiScalePreference = createStoredPreference<UiScale>({
	keyPrefix: "reelvault:ui:scale:",
	parse: (raw) => {
		const stored = Number.parseInt(raw ?? "", 10);

		return UI_SCALES.find((scale) => scale === stored) ?? DEFAULT_UI_SCALE;
	},
	serialize: (scale) => String(scale),
	defaultValue: DEFAULT_UI_SCALE,
	isValid: (scale) => UI_SCALES.includes(scale),
});

export function getUiScale(profileId: string | undefined): UiScale {
	if (!profileId) return DEFAULT_UI_SCALE;

	return uiScalePreference.get(profileId);
}

export function setUiScale(profileId: string, scale: UiScale): void {
	uiScalePreference.set(scale, profileId);
}

/** Back to the default scale (100%). */
export function resetUiScale(profileId: string): void {
	uiScalePreference.reset(profileId);
}

/** Applies the preference through the root CSS variable consumed by the document font-size. */
export function applyUiScale(scale: UiScale, root: HTMLElement = document.documentElement): void {
	root.style.setProperty("--ui-scale", String(scale / 100));
}

export function subscribeUiScale(listener: () => void): () => void {
	return uiScalePreference.subscribe(listener);
}
