import { createStoredPreference } from "./storage-preferences";

export const PROFILE_ACCENTS = ["default", "blue", "amber", "rose"] as const;
export type ProfileAccent = (typeof PROFILE_ACCENTS)[number];

export const DEFAULT_PROFILE_ACCENT: ProfileAccent = "default";

/** Display-only accent: no server field exists, so each profile keeps its own local choice. */
export const profileAccentPreference = createStoredPreference<ProfileAccent>({
	keyPrefix: "reelvault:ui:accent:",
	parse: (raw) => PROFILE_ACCENTS.find((accent) => accent === raw) ?? DEFAULT_PROFILE_ACCENT,
	serialize: (accent) => accent,
	defaultValue: DEFAULT_PROFILE_ACCENT,
	isValid: (accent) => PROFILE_ACCENTS.includes(accent),
});

export function getProfileAccent(profileId: string | undefined): ProfileAccent {
	if (!profileId) return DEFAULT_PROFILE_ACCENT;

	return profileAccentPreference.get(profileId);
}

export function setProfileAccent(profileId: string, accent: ProfileAccent): void {
	profileAccentPreference.set(accent, profileId);
}

/** Back to the default accent. */
export function resetProfileAccent(profileId: string): void {
	profileAccentPreference.reset(profileId);
}

/** The CSS rules in globals.css map this token back onto the existing theme colours. */
export function applyProfileAccent(accent: ProfileAccent, root: HTMLElement = document.documentElement): void {
	if (accent === DEFAULT_PROFILE_ACCENT) delete root.dataset.accent;
	else root.dataset.accent = accent;
}

export function subscribeProfileAccent(listener: () => void): () => void {
	return profileAccentPreference.subscribe(listener);
}
