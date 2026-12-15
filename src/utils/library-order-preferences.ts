import { toSorted } from "./compat";
import { createStoredPreference } from "./storage-preferences";

const STORAGE_PREFIX = "reelvault:web:libraryOrder:";

/** Stored ids are a preference only; libraries the server no longer sends are dropped. */
export function parseLibraryOrder(raw: string | null | undefined): string[] {
	if (!raw) return [];

	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return [];
	}

	if (!Array.isArray(parsed)) return [];

	return [...new Set(parsed.filter((id): id is string => typeof id === "string"))];
}

export function serializeLibraryOrder(ids: readonly string[]): string {
	return JSON.stringify(ids);
}

export const libraryOrderPreference = createStoredPreference<string[]>({
	keyPrefix: STORAGE_PREFIX,
	parse: parseLibraryOrder,
	serialize: (ids) => serializeLibraryOrder(ids),
	defaultValue: [],
});

/** `useSyncExternalStore` compares snapshots by identity, so the parsed array must be cached per stored value. */
export function getLibraryOrder(profileId: string): string[] {
	return libraryOrderPreference.get(profileId);
}

export function setLibraryOrder(profileId: string, ids: readonly string[]): void {
	libraryOrderPreference.set([...ids], profileId);
}

export function resetLibraryOrder(profileId: string): void {
	libraryOrderPreference.reset(profileId);
}

export function subscribeLibraryOrder(listener: () => void): () => void {
	return libraryOrderPreference.subscribe(listener);
}

/** Profiles may keep their own order; libraries without a stored position keep the server order. */
export function applyLibraryOrder<T extends { id: string }>(ids: readonly string[], libraries: readonly T[]): T[] {
	const positions = new Map(ids.map((id, index) => [id, index]));

	return toSorted(libraries, (a, b) => {
		const aPosition = positions.get(a.id) ?? Number.MAX_SAFE_INTEGER;
		const bPosition = positions.get(b.id) ?? Number.MAX_SAFE_INTEGER;

		return aPosition - bPosition;
	});
}

/** Swap with the neighbour in the full server order, then persist the result. */
export function moveLibrary(ids: readonly string[], libraries: ReadonlyArray<{ id: string }>, id: string, direction: -1 | 1): string[] {
	const fullOrder = applyLibraryOrder(ids, libraries).map((library) => library.id);
	const from = fullOrder.indexOf(id);
	const to = from + direction;
	if (from < 0 || to < 0 || to >= fullOrder.length) return fullOrder;

	const moved = fullOrder[from];
	const neighbour = fullOrder[to];
	if (moved === undefined || neighbour === undefined) return fullOrder;

	fullOrder[from] = neighbour;
	fullOrder[to] = moved;

	return fullOrder;
}
