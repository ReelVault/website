import { createSnapshotReader, createStorageChannel } from "./storage-preferences";

export const DASHBOARD_ROW_IDS = ["continueWatching", "recommendations", "popular", "lastAdded"] as const;

export type DashboardRowId = (typeof DASHBOARD_ROW_IDS)[number];

export interface DashboardRowPreferences {
	hidden: DashboardRowId[];
	order: DashboardRowId[];
}

export const DEFAULT_DASHBOARD_ROW_PREFERENCES: DashboardRowPreferences = {
	hidden: [],
	order: [...DASHBOARD_ROW_IDS],
};

const STORAGE_PREFIX = "reelvault:web:dashboardRows:";

const channel = createStorageChannel((key) => key.startsWith(STORAGE_PREFIX));

const ROW_ID_SET: ReadonlySet<string> = new Set(DASHBOARD_ROW_IDS);
const isRowId = (value: unknown): value is DashboardRowId => typeof value === "string" && ROW_ID_SET.has(value);

/** Unknown ids are dropped; a missing row keeps its default position. */
export function parseDashboardRowPreferences(raw: string | null | undefined): DashboardRowPreferences {
	if (!raw) return { hidden: [], order: [...DASHBOARD_ROW_IDS] };

	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return { hidden: [], order: [...DASHBOARD_ROW_IDS] };
	}

	if (typeof parsed !== "object" || parsed === null) return { hidden: [], order: [...DASHBOARD_ROW_IDS] };

	const value = parsed as { hidden?: unknown; order?: unknown };
	const hidden = [...new Set(Array.isArray(value.hidden) ? value.hidden.filter(isRowId) : [])];
	const picked = [...new Set(Array.isArray(value.order) ? value.order.filter(isRowId) : [])];
	const order = [...picked, ...DASHBOARD_ROW_IDS.filter((id) => !picked.includes(id))];

	return { hidden, order };
}

export function serializeDashboardRowPreferences(preferences: DashboardRowPreferences): string {
	return JSON.stringify({ hidden: preferences.hidden, order: preferences.order });
}

export function isDefaultDashboardRowPreferences(preferences: DashboardRowPreferences): boolean {
	return serializeDashboardRowPreferences(preferences) === serializeDashboardRowPreferences(DEFAULT_DASHBOARD_ROW_PREFERENCES);
}

export function toggleDashboardRow(preferences: DashboardRowPreferences, id: DashboardRowId): DashboardRowPreferences {
	return {
		...preferences,
		hidden: preferences.hidden.includes(id) ? preferences.hidden.filter((row) => row !== id) : [...preferences.hidden, id],
	};
}

export function moveDashboardRow(preferences: DashboardRowPreferences, id: DashboardRowId, direction: -1 | 1): DashboardRowPreferences {
	const from = preferences.order.indexOf(id);
	const to = from + direction;
	if (from < 0 || to < 0 || to >= preferences.order.length) return preferences;

	const order = [...preferences.order];
	const moved = order[from];
	const neighbour = order[to];
	if (moved === undefined || neighbour === undefined) return preferences;

	order[from] = neighbour;
	order[to] = moved;

	return { ...preferences, order };
}

/** Row layout is a display choice: the server has no profile field for it. */
const readDashboardRowPreferences = createSnapshotReader(channel.read, parseDashboardRowPreferences);

/** `useSyncExternalStore` compares snapshots by identity, so the parsed object must be cached per stored value. */
export function getDashboardRowPreferences(profileId: string): DashboardRowPreferences {
	return readDashboardRowPreferences(`${STORAGE_PREFIX}${profileId}`);
}

export function setDashboardRowPreferences(profileId: string, preferences: DashboardRowPreferences): void {
	channel.write(`${STORAGE_PREFIX}${profileId}`, serializeDashboardRowPreferences(preferences));
	channel.emit();
}

export function resetDashboardRowPreferences(profileId: string): void {
	channel.write(`${STORAGE_PREFIX}${profileId}`, null);
	channel.emit();
}

export function subscribeDashboardRowPreferences(listener: () => void): () => void {
	return channel.subscribe(listener);
}
