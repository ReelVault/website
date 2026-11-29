const STORAGE_PREFIX = "reelvault:web:spoilerFree:";

const listeners = new Set<() => void>();
let storageBound = false;

function readStored(key: string): boolean {
	try {
		return localStorage.getItem(key) === "true";
	} catch {
		return false;
	}
}

function writeStored(key: string, enabled: boolean): void {
	try {
		localStorage.setItem(key, String(enabled));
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
		if (event.key?.startsWith(STORAGE_PREFIX)) emit();
	});
}

/** The server has no profile field for this, so the choice is stored per profile locally. */
export function getSpoilerFree(profileId: string): boolean {
	return readStored(`${STORAGE_PREFIX}${profileId}`);
}

export function setSpoilerFree(profileId: string, enabled: boolean): void {
	writeStored(`${STORAGE_PREFIX}${profileId}`, enabled);
	emit();
}

export function subscribeSpoilerFree(listener: () => void): () => void {
	listeners.add(listener);
	bindStorageEvents();

	return () => {
		listeners.delete(listener);
	};
}
