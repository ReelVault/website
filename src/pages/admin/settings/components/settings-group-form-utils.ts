import type { SystemSettingItemView } from "@reelvault/sdk";

import { isRecord } from "@/utils/type-guards";

import { getSettingDescription, getSettingLabel } from "./settings-i18n-registry";

/** Content-based identity: a fresh array with the same keys/values does not invalidate the form. */
export function settingsRevision(items: readonly SystemSettingItemView[]): string {
	return items.map((item) => `${item.key}:${JSON.stringify(item.value)}`).join("|");
}

export function isItemModified(item: SystemSettingItemView, value: unknown) {
	const original: unknown = item.value;
	if (Array.isArray(value) && Array.isArray(original)) {
		return value.join(",") !== original.join(",");
	}

	return value !== original;
}

export function hasModifiedItems(values: Record<string, unknown>, items: SystemSettingItemView[]): boolean {
	return items.some((item) => {
		const current = readItemValue(values, item.key);

		return current !== undefined && isItemModified(item, current);
	});
}

export function resolveFieldValue(fieldValue: unknown, fallback: unknown): unknown {
	return fieldValue ?? fallback;
}

/**
 * Setting keys contain dots (`system.resources.monitoringEnabled`), which
 * TanStack Form interprets as nested paths. Build the baseline nested too, so
 * field reads/writes and the dirty check all resolve the same location.
 */
export function buildInitial(items: SystemSettingItemView[]): Record<string, unknown> {
	const initial: Record<string, unknown> = {};
	for (const item of items) {
		setNestedValue(initial, item.key.split("."), item.value);
	}

	return initial;
}

/**
 * Per-field resync (the `9d0ca15` pattern): a field whose local value still
 * equals the previously synced server value adopts the new server value,
 * while a field the user edited since then keeps its unsaved edit. Keys new
 * to `next` adopt outright; keys dropped from `next` disappear.
 */
export function mergeSettingValues(
	previousItems: readonly SystemSettingItemView[],
	currentValues: Record<string, unknown>,
	nextItems: readonly SystemSettingItemView[],
): Record<string, unknown> {
	const merged = buildInitial([...nextItems]);
	const previousByKey = new Map(previousItems.map((item) => [item.key, item]));
	for (const item of nextItems) {
		const previous = previousByKey.get(item.key);
		const current = readItemValue(currentValues, item.key);
		if (previous && current !== undefined && isItemModified(previous, current)) {
			setNestedValue(merged, item.key.split("."), current);
		}
	}

	return merged;
}

/** Reads a dotted setting key from the nested form values. */
export function readItemValue(values: Record<string, unknown>, key: string): unknown {
	let cursor: unknown = values;
	for (const segment of key.split(".")) {
		if (!isRecord(cursor)) return undefined;

		cursor = cursor[segment];
	}

	return cursor;
}

function setNestedValue(target: Record<string, unknown>, path: string[], value: unknown): void {
	let cursor = target;
	for (const key of path.slice(0, -1)) {
		const next = cursor[key];
		if (isRecord(next)) {
			cursor = next;
		} else {
			const created: Record<string, unknown> = {};
			cursor[key] = created;
			cursor = created;
		}
	}

	const last = path.at(-1);
	if (last !== undefined) cursor[last] = value;
}

/** Matches a lowercase query against the setting's key, translated name and description. */
export function matchesSettingSearch(item: SystemSettingItemView, normalizedQuery: string): boolean {
	return [item.key, getSettingLabel(item.key), getSettingDescription(item.key)].some((text) =>
		text.toLowerCase().includes(normalizedQuery),
	);
}
