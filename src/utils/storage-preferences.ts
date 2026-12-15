/**
 * Shared plumbing for the device-local preferences kept in localStorage.
 *
 * Every preference module needs the same things: guarded storage access
 * (private mode throws), a listener set fanned out to `useSyncExternalStore`
 * with snapshot caching, and a cross-tab `storage` event bridge bound once.
 * `createStoredPreference` is the one place that carries that code; domain
 * modules only declare their key, parse and serialize functions.
 */
import { useSyncExternalStore } from "react";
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
		if (storageBound || typeof window === "undefined" || typeof window.addEventListener !== "function") return;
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

export interface StoredPreference<T> {
	get: (scope?: string) => T;
	set: (value: T, scope?: string) => void;
	reset: (scope?: string) => void;
	subscribe: (listener: () => void) => () => void;
	getServerSnapshot: () => T;
}

/** React binding for a stored preference. Kept at module level: hooks cannot be created inside the factory. */
export function useStoredPreference<T>(preference: StoredPreference<T>, scope?: string): T {
	return useSyncExternalStore(preference.subscribe, () => preference.get(scope), preference.getServerSnapshot);
}

export interface CreateStoredPreferenceOptions<T> {
	/** Exact localStorage key for a device-global preference. */
	key?: string;
	/** Key prefix for a scoped preference; the scope (usually a profile id) is appended. */
	keyPrefix?: string;
	/** Scope used when none is given (e.g. the player's `guest` chapter-thumbnail key). */
	defaultScope?: string;
	parse: (raw: string | null) => T;
	serialize: (value: T) => string;
	/** Value served to server snapshots, and written back by a `default` reset. */
	defaultValue: T;
	/** `remove` (default) drops the stored key; `default` writes the serialized default. */
	resetMode?: "remove" | "default";
	/** When given, values failing the check are not written nor announced. */
	isValid?: (value: T) => boolean;
}

/**
 * One stored preference: guarded reads with per-key snapshot caching, writes
 * that announce through the channel, and cross-tab `storage` events. Stored
 * keys and value formats are whatever `key`/`keyPrefix`, `parse` and
 * `serialize` say, so existing data keeps working unchanged.
 */
export function createStoredPreference<T>(options: CreateStoredPreferenceOptions<T>): StoredPreference<T> {
	const { keyPrefix = "" } = options;
	const channel = createStorageChannel((storedKey) =>
		options.key !== undefined ? storedKey === options.key : storedKey.startsWith(keyPrefix),
	);
	const read = createSnapshotReader(channel.read, options.parse);

	const resolveKey = (scope?: string): string => options.key ?? `${keyPrefix}${scope ?? options.defaultScope ?? ""}`;

	const get = (scope?: string): T => read(resolveKey(scope));

	const set = (value: T, scope?: string): void => {
		if (options.isValid && !options.isValid(value)) return;

		channel.write(resolveKey(scope), options.serialize(value));
		channel.emit();
	};

	const reset = (scope?: string): void => {
		channel.write(resolveKey(scope), options.resetMode === "default" ? options.serialize(options.defaultValue) : null);
		channel.emit();
	};

	const preference: StoredPreference<T> = {
		get,
		set,
		reset,
		subscribe: channel.subscribe,
		getServerSnapshot: () => options.defaultValue,
	};

	return preference;
}

/** Resets every given preference for `scope`; one blocked store never stops the rest. */
export function resetStoredPreferences(scope: string | undefined, preferences: Iterable<Pick<StoredPreference<unknown>, "reset">>): void {
	for (const preference of preferences) {
		try {
			preference.reset(scope);
		} catch {
			// Browser storage is best-effort (private mode / disabled storage).
		}
	}
}
