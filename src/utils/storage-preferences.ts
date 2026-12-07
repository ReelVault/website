/**
 * Shared plumbing for the per-profile preferences kept in localStorage.
 *
 * Every preference module needs the same three things: guarded storage access
 * (private mode throws), a listener set fanned out to `useSyncExternalStore`,
 * and a cross-tab `storage` event bridge bound once. Seven modules carried
 * their own copy of that code.
 */
export interface StorageChannel {
	read: (key: string) => string | null;
	write: (key: string, value: string | null) => void;
	emit: () => void;
	subscribe: (listener: () => void) => () => void;
}

export function createStorageChannel(matchesKey: (key: string) => boolean): StorageChannel {
	const listeners = new Set<() => void>();
	let storageBound = false;

	const emit = (): void => {
		for (const listener of listeners) listener();
	};

	const bindStorageEvents = (): void => {
		if (storageBound || typeof window === "undefined") return;
		storageBound = true;
		window.addEventListener("storage", (event) => {
			if (event.key !== null && matchesKey(event.key)) emit();
		});
	};

	return {
		read: (key) => {
			try {
				return localStorage.getItem(key);
			} catch {
				return null;
			}
		},
		write: (key, value) => {
			try {
				if (value === null) localStorage.removeItem(key);
				else localStorage.setItem(key, value);
			} catch {
				// Browser storage is best-effort (private mode / disabled storage).
			}
		},
		emit,
		subscribe: (listener) => {
			listeners.add(listener);
			bindStorageEvents();

			return () => {
				listeners.delete(listener);
			};
		},
	};
}

/**
 * `useSyncExternalStore` compares snapshots by identity, so a parsed value must
 * be cached per stored raw string. Returns a reader keyed by storage key.
 */
export function createSnapshotReader<T>(read: (key: string) => string | null, parse: (raw: string | null) => T): (key: string) => T {
	const cache = new Map<string, { raw: string | null; value: T }>();

	return (key) => {
		const raw = read(key);
		const cached = cache.get(key);
		if (cached?.raw === raw) return cached.value;

		const value = parse(raw);
		cache.set(key, { raw, value });

		return value;
	};
}
