export const DETAILS_SECTION_IDS = ["cast", "seasons", "history", "similar", "technicalInfo"] as const;
export const DETAILS_META_CHIP_IDS = ["year", "genres", "versions"] as const;

export type DetailsSectionId = (typeof DETAILS_SECTION_IDS)[number];
export type DetailsMetaChipId = (typeof DETAILS_META_CHIP_IDS)[number];

export interface DetailsViewPreferences {
	hiddenSections: readonly DetailsSectionId[];
	metaOrder: readonly DetailsMetaChipId[];
}

export const DEFAULT_DETAILS_VIEW_PREFERENCES: DetailsViewPreferences = {
	hiddenSections: [],
	metaOrder: DETAILS_META_CHIP_IDS,
};

const STORAGE_PREFIX = "reelvault:web:detailsLayout:";

const listeners = new Set<() => void>();
let storageBound = false;

const SECTION_ID_SET: ReadonlySet<string> = new Set(DETAILS_SECTION_IDS);
const META_CHIP_ID_SET: ReadonlySet<string> = new Set(DETAILS_META_CHIP_IDS);

const isSectionId = (value: unknown): value is DetailsSectionId => typeof value === "string" && SECTION_ID_SET.has(value);
const isMetaChipId = (value: unknown): value is DetailsMetaChipId => typeof value === "string" && META_CHIP_ID_SET.has(value);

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

/** Invalid or stale stored values fall back to the default layout. */
export function parseDetailsViewPreferences(raw: string | null | undefined): DetailsViewPreferences {
	if (!raw) return { hiddenSections: [], metaOrder: DETAILS_META_CHIP_IDS };

	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return { hiddenSections: [], metaOrder: DETAILS_META_CHIP_IDS };
	}

	if (typeof parsed !== "object" || parsed === null) return { hiddenSections: [], metaOrder: DETAILS_META_CHIP_IDS };

	const value = parsed as { hiddenSections?: unknown; metaOrder?: unknown };
	const hidden = Array.isArray(value.hiddenSections) ? value.hiddenSections.filter(isSectionId) : [];
	const order = Array.isArray(value.metaOrder) ? value.metaOrder.filter(isMetaChipId) : [];
	const hiddenSections = [...new Set(hidden)];
	const picked = [...new Set(order)];

	return {
		hiddenSections,
		metaOrder: [...picked, ...DETAILS_META_CHIP_IDS.filter((id) => !picked.includes(id))],
	};
}

export function serializeDetailsViewPreferences(preferences: DetailsViewPreferences): string {
	return JSON.stringify({ hiddenSections: preferences.hiddenSections, metaOrder: preferences.metaOrder });
}

export function isDetailsSectionVisible(preferences: DetailsViewPreferences, id: DetailsSectionId): boolean {
	return !preferences.hiddenSections.includes(id);
}

export function toggleDetailsSection(preferences: DetailsViewPreferences, id: DetailsSectionId): DetailsViewPreferences {
	return {
		...preferences,
		hiddenSections: isDetailsSectionVisible(preferences, id)
			? [...preferences.hiddenSections, id]
			: preferences.hiddenSections.filter((section) => section !== id),
	};
}

export function moveDetailsMetaChip(preferences: DetailsViewPreferences, id: DetailsMetaChipId, direction: -1 | 1): DetailsViewPreferences {
	const from = preferences.metaOrder.indexOf(id);
	const to = from + direction;
	if (from < 0 || to < 0 || to >= preferences.metaOrder.length) return preferences;

	const metaOrder = [...preferences.metaOrder];
	const moved = metaOrder[from];
	const neighbor = metaOrder[to];
	if (moved === undefined || neighbor === undefined) return preferences;

	metaOrder[from] = neighbor;
	metaOrder[to] = moved;

	return { ...preferences, metaOrder };
}

/** These choices stay local: no server profile-preference field exposes them. */
const detailsViewSnapshotCache = new Map<string, { raw: string | null; value: DetailsViewPreferences }>();

/** `useSyncExternalStore` compares snapshots by identity, so the parsed object must be cached per stored value. */
export function getDetailsViewPreferences(profileId: string): DetailsViewPreferences {
	const key = `${STORAGE_PREFIX}${profileId}`;
	const raw = readStored(key);
	const cached = detailsViewSnapshotCache.get(key);
	if (cached?.raw === raw) return cached.value;

	const value = parseDetailsViewPreferences(raw);
	detailsViewSnapshotCache.set(key, { raw, value });

	return value;
}

export function setDetailsViewPreferences(profileId: string, preferences: DetailsViewPreferences): void {
	writeStored(`${STORAGE_PREFIX}${profileId}`, serializeDetailsViewPreferences(preferences));
	emit();
}

export function resetDetailsViewPreferences(profileId: string): void {
	writeStored(`${STORAGE_PREFIX}${profileId}`, null);
	emit();
}

export function subscribeDetailsViewPreferences(listener: () => void): () => void {
	listeners.add(listener);
	bindStorageEvents();

	return () => {
		listeners.delete(listener);
	};
}
