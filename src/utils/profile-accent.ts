export const PROFILE_ACCENTS = ["default", "blue", "amber", "rose"] as const;
export type ProfileAccent = (typeof PROFILE_ACCENTS)[number];

export const DEFAULT_PROFILE_ACCENT: ProfileAccent = "default";
const STORAGE_PREFIX = "reelvault:ui:accent";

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

/** Display-only accent: no server field exists, so each profile keeps its own local choice. */
export function getProfileAccent(profileId: string | undefined): ProfileAccent {
	const stored = readStored(profileId ?? "");

	return PROFILE_ACCENTS.find((accent) => accent === stored) ?? DEFAULT_PROFILE_ACCENT;
}

export function setProfileAccent(profileId: string, accent: ProfileAccent): void {
	if (!PROFILE_ACCENTS.includes(accent)) return;

	writeStored(profileId, accent);
	for (const listener of listeners) listener();
}

/** Back to the default accent. */
export function resetProfileAccent(profileId: string): void {
	removeStored(profileId);
	for (const listener of listeners) listener();
}

/** The CSS rules in globals.css map this token back onto the existing theme colours. */
export function applyProfileAccent(accent: ProfileAccent, root: HTMLElement = document.documentElement): void {
	if (accent === DEFAULT_PROFILE_ACCENT) delete root.dataset.accent;
	else root.dataset.accent = accent;
}

export function subscribeProfileAccent(listener: () => void): () => void {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
}
