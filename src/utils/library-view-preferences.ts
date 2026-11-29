import type { MetadataType } from "@reelvault/sdk";

export const LIBRARY_VIEW_MODES = ["grid", "list"] as const;
export const LIBRARY_CARD_SIZES = ["compact", "normal", "large"] as const;
export const LIBRARY_DEFAULT_SORT_BY_VALUES = ["title", "sortTitle", "releaseDate", "popularity", "recentlyAdded", "updatedAt"] as const;
export const LIBRARY_DEFAULT_SORT_ORDER_VALUES = ["asc", "desc"] as const;
export const LIBRARY_DEFAULT_TYPE_VALUES = ["all", "movie", "tv_show"] as const;

export type LibraryViewMode = (typeof LIBRARY_VIEW_MODES)[number];
export type LibraryCardSize = (typeof LIBRARY_CARD_SIZES)[number];
export type LibrarySortBy = (typeof LIBRARY_DEFAULT_SORT_BY_VALUES)[number];
export type LibrarySortOrder = (typeof LIBRARY_DEFAULT_SORT_ORDER_VALUES)[number];
export type LibraryDefaultType = (typeof LIBRARY_DEFAULT_TYPE_VALUES)[number];

export interface LibraryDefaultFilters {
	type: LibraryDefaultType;
	genreIds: string[];
	sortBy: LibrarySortBy;
	sortOrder: LibrarySortOrder;
}

export interface LibraryViewPreferences {
	view: LibraryViewMode;
	cardSize: LibraryCardSize;
	defaultFilters: LibraryDefaultFilters;
}

export const DEFAULT_LIBRARY_VIEW_PREFERENCES: LibraryViewPreferences = {
	view: "grid",
	cardSize: "normal",
	defaultFilters: { type: "all", genreIds: [], sortBy: "title", sortOrder: "asc" },
};

const STORAGE_PREFIX = "reelvault:web:libraryView:";

const listeners = new Set<() => void>();
let storageBound = false;

const VIEW_MODE_SET: ReadonlySet<string> = new Set(LIBRARY_VIEW_MODES);
const CARD_SIZE_SET: ReadonlySet<string> = new Set(LIBRARY_CARD_SIZES);
const SORT_BY_SET: ReadonlySet<string> = new Set(LIBRARY_DEFAULT_SORT_BY_VALUES);
const SORT_ORDER_SET: ReadonlySet<string> = new Set(LIBRARY_DEFAULT_SORT_ORDER_VALUES);
const TYPE_SET: ReadonlySet<string> = new Set(LIBRARY_DEFAULT_TYPE_VALUES);

const isViewMode = (value: unknown): value is LibraryViewMode => typeof value === "string" && VIEW_MODE_SET.has(value);
const isCardSize = (value: unknown): value is LibraryCardSize => typeof value === "string" && CARD_SIZE_SET.has(value);
const isSortBy = (value: unknown): value is LibrarySortBy => typeof value === "string" && SORT_BY_SET.has(value);
const isSortOrder = (value: unknown): value is LibrarySortOrder => typeof value === "string" && SORT_ORDER_SET.has(value);
const isDefaultType = (value: unknown): value is LibraryDefaultType => typeof value === "string" && TYPE_SET.has(value);

function readStored(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function writeStored(key: string, value: string | null): void {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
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

/** Stale or hand-edited values fall back field by field to the defaults. */
export function parseLibraryViewPreferences(raw: string | null | undefined): LibraryViewPreferences {
	const defaults = DEFAULT_LIBRARY_VIEW_PREFERENCES;
	if (!raw) return { view: defaults.view, cardSize: defaults.cardSize, defaultFilters: { ...defaults.defaultFilters, genreIds: [] } };

	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return { view: defaults.view, cardSize: defaults.cardSize, defaultFilters: { ...defaults.defaultFilters, genreIds: [] } };
	}

	if (typeof parsed !== "object" || parsed === null) {
		return { view: defaults.view, cardSize: defaults.cardSize, defaultFilters: { ...defaults.defaultFilters, genreIds: [] } };
	}

	const value = parsed as Partial<LibraryViewPreferences>;
	const filters = value.defaultFilters;
	const type: LibraryDefaultType = isDefaultType(filters?.type) ? filters.type : defaults.defaultFilters.type;
	const genreIds = Array.isArray(filters?.genreIds)
		? [...new Set(filters.genreIds.filter((id): id is string => typeof id === "string"))]
		: [];

	return {
		view: isViewMode(value.view) ? value.view : defaults.view,
		cardSize: isCardSize(value.cardSize) ? value.cardSize : defaults.cardSize,
		defaultFilters: {
			type,
			genreIds,
			sortBy: isSortBy(filters?.sortBy) ? filters.sortBy : defaults.defaultFilters.sortBy,
			sortOrder: isSortOrder(filters?.sortOrder) ? filters.sortOrder : defaults.defaultFilters.sortOrder,
		},
	};
}

export function serializeLibraryViewPreferences(preferences: LibraryViewPreferences): string {
	return JSON.stringify({
		view: preferences.view,
		cardSize: preferences.cardSize,
		defaultFilters: {
			type: preferences.defaultFilters.type,
			genreIds: preferences.defaultFilters.genreIds,
			sortBy: preferences.defaultFilters.sortBy,
			sortOrder: preferences.defaultFilters.sortOrder,
		},
	});
}

export function isDefaultLibraryViewPreferences(preferences: LibraryViewPreferences): boolean {
	return serializeLibraryViewPreferences(preferences) === serializeLibraryViewPreferences(DEFAULT_LIBRARY_VIEW_PREFERENCES);
}

/** Display-only choices: the server has no profile field for layout or library defaults. */
const libraryViewSnapshotCache = new Map<string, { raw: string | null; value: LibraryViewPreferences }>();

/** `useSyncExternalStore` compares snapshots by identity, so the parsed object must be cached per stored value. */
export function getLibraryViewPreferences(profileId: string): LibraryViewPreferences {
	const key = `${STORAGE_PREFIX}${profileId}`;
	const raw = readStored(key);
	const cached = libraryViewSnapshotCache.get(key);
	if (cached?.raw === raw) return cached.value;

	const value = parseLibraryViewPreferences(raw);
	libraryViewSnapshotCache.set(key, { raw, value });

	return value;
}

export function setLibraryViewPreferences(profileId: string, preferences: LibraryViewPreferences): void {
	writeStored(`${STORAGE_PREFIX}${profileId}`, serializeLibraryViewPreferences(preferences));
	emit();
}

/** Remember the sorting chosen in a library as the profile's next default. */
export function setLibraryViewSort(
	profileId: string,
	patch: Partial<Pick<LibraryDefaultFilters, "sortBy" | "sortOrder">>,
): void {
	const current = getLibraryViewPreferences(profileId);

	setLibraryViewPreferences(profileId, { ...current, defaultFilters: { ...current.defaultFilters, ...patch } });
}

export function resetLibraryViewPreferences(profileId: string): void {
	writeStored(`${STORAGE_PREFIX}${profileId}`, null);
	emit();
}

export function subscribeLibraryViewPreferences(listener: () => void): () => void {
	listeners.add(listener);
	bindStorageEvents();

	return () => {
		listeners.delete(listener);
	};
}

/** The default type only applies when the library being opened is of that type. */
export function defaultTypeForLibrary(type: LibraryDefaultType, libraryType: MetadataType): MetadataType | undefined {
	return type === libraryType ? type : undefined;
}
