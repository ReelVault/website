import { createStorageChannel } from "./storage-preferences";

const STORAGE_PREFIX = "reelvault:web:spoilerFree:";

const channel = createStorageChannel((key) => key.startsWith(STORAGE_PREFIX));

/** The server has no profile field for this, so the choice is stored per profile locally. */
export function getSpoilerFree(profileId: string): boolean {
	return channel.read(`${STORAGE_PREFIX}${profileId}`) === "true";
}

export function setSpoilerFree(profileId: string, enabled: boolean): void {
	channel.write(`${STORAGE_PREFIX}${profileId}`, String(enabled));
	channel.emit();
}

/** Back to the unset default (spoilers shown). */
export function resetSpoilerFree(profileId: string): void {
	channel.write(`${STORAGE_PREFIX}${profileId}`, null);
	channel.emit();
}

export function subscribeSpoilerFree(listener: () => void): () => void {
	return channel.subscribe(listener);
}
