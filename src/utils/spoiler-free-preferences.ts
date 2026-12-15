import { createStoredPreference } from "./storage-preferences";

/** The server has no profile field for this, so the choice is stored per profile locally. */
export const spoilerFreePreference = createStoredPreference<boolean>({
	keyPrefix: "reelvault:web:spoilerFree:",
	parse: (raw) => raw === "true",
	serialize: (enabled) => String(enabled),
	defaultValue: false,
});

export function getSpoilerFree(profileId: string): boolean {
	return spoilerFreePreference.get(profileId);
}

export function setSpoilerFree(profileId: string, enabled: boolean): void {
	spoilerFreePreference.set(enabled, profileId);
}

/** Back to the unset default (spoilers shown). */
export function resetSpoilerFree(profileId: string): void {
	spoilerFreePreference.reset(profileId);
}

export function subscribeSpoilerFree(listener: () => void): () => void {
	return spoilerFreePreference.subscribe(listener);
}
