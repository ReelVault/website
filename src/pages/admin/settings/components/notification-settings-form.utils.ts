import type { SystemSettingItemView } from "@reelvault/sdk";
import { MUTABLE_NOTIFICATION_CATEGORIES } from "@/utils/notification-preferences";
import { buildInitial, readItemValue } from "./settings-group-form-utils";

export const NOTIFICATION_SETTING_KEYS = [
	"notifications.disabledCategories",
	"notifications.digestWindowMinutes",
	"notifications.quietHoursStart",
	"notifications.quietHoursEnd",
	"notifications.channelLimitPerHour",
] as const;

type NotificationSettingKey = (typeof NOTIFICATION_SETTING_KEYS)[number];

export interface NotificationFormValues {
	notifications: {
		disabledCategories: string[];
		digestWindowMinutes: string;
		quietHoursStart: string;
		quietHoursEnd: string;
		channelLimitPerHour: string;
	};
}

type NotificationField = keyof NotificationFormValues["notifications"];
export type NotificationSettingErrors = Partial<Record<NotificationField | "quietHoursPair", true>>;

/** Server-defined limits: `HH:MM` in server local time, or empty when quiet hours are off. */
export const NOTIFICATION_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function asString(value: unknown): string {
	return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

/** Seeds text drafts for numbers so the form can reject a bad input without committing it. */
export function buildNotificationFormValues(items: readonly SystemSettingItemView[]): NotificationFormValues {
	const values = buildInitial([...items]);
	const read = (field: NotificationField): unknown => readItemValue(values, `notifications.${field}`);
	const categories = read("disabledCategories");

	return {
		notifications: {
			disabledCategories: Array.isArray(categories) ? categories.map((category) => String(category)) : [],
			digestWindowMinutes: asString(read("digestWindowMinutes")),
			quietHoursStart: asString(read("quietHoursStart")),
			quietHoursEnd: asString(read("quietHoursEnd")),
			channelLimitPerHour: asString(read("channelLimitPerHour")),
		},
	};
}

/**
 * Per-field resync: a field whose draft still equals the previously synced
 * server value adopts the new server value, while an edited field keeps its
 * unsaved draft.
 */
export function mergeNotificationFormValues(
	previousItems: readonly SystemSettingItemView[],
	currentValues: NotificationFormValues,
	nextItems: readonly SystemSettingItemView[],
): NotificationFormValues {
	const previous = buildNotificationFormValues(previousItems).notifications;
	const next = buildNotificationFormValues(nextItems).notifications;
	const current = currentValues.notifications;

	return {
		notifications: {
			disabledCategories:
				current.disabledCategories.join(",") === previous.disabledCategories.join(",")
					? next.disabledCategories
					: current.disabledCategories,
			digestWindowMinutes:
				current.digestWindowMinutes === previous.digestWindowMinutes ? next.digestWindowMinutes : current.digestWindowMinutes,
			quietHoursStart: current.quietHoursStart === previous.quietHoursStart ? next.quietHoursStart : current.quietHoursStart,
			quietHoursEnd: current.quietHoursEnd === previous.quietHoursEnd ? next.quietHoursEnd : current.quietHoursEnd,
			channelLimitPerHour:
				current.channelLimitPerHour === previous.channelLimitPerHour ? next.channelLimitPerHour : current.channelLimitPerHour,
		},
	};
}

/**
 * Whether the draft differs from the server values `items` carries — the
 * same per-field equalities `mergeNotificationFormValues` uses (categories
 * by `join(",")`, the text times/numbers by value).
 */
export function hasNotificationChanges(values: NotificationFormValues, items: readonly SystemSettingItemView[]): boolean {
	const baseline = buildNotificationFormValues(items).notifications;
	const current = values.notifications;

	return (
		current.disabledCategories.join(",") !== baseline.disabledCategories.join(",") ||
		current.digestWindowMinutes !== baseline.digestWindowMinutes ||
		current.quietHoursStart !== baseline.quietHoursStart ||
		current.quietHoursEnd !== baseline.quietHoursEnd ||
		current.channelLimitPerHour !== baseline.channelLimitPerHour
	);
}

export function notificationSettingBounds(
	items: readonly SystemSettingItemView[],
	field: "digestWindowMinutes" | "channelLimitPerHour",
): { min: number; max: number } {
	const item = items.find((candidate) => candidate.key === `notifications.${field}`);

	return {
		min: typeof item?.min === "number" ? item.min : 0,
		max: typeof item?.max === "number" ? item.max : Number.MAX_SAFE_INTEGER,
	};
}

/** Mirrors the server's per-key ranges and the quiet-hours cross-field rule. */
export function validateNotificationSettings(
	values: NotificationFormValues,
	items: readonly SystemSettingItemView[],
): NotificationSettingErrors {
	const errors: NotificationSettingErrors = {};
	for (const field of ["digestWindowMinutes", "channelLimitPerHour"] as const) {
		const draft = values.notifications[field].trim();
		const { min, max } = notificationSettingBounds(items, field);
		const parsed = Number(draft);
		if (draft === "" || !Number.isFinite(parsed) || parsed < min || parsed > max) errors[field] = true;
	}

	const start = values.notifications.quietHoursStart.trim();
	const end = values.notifications.quietHoursEnd.trim();
	if (start !== "" && !NOTIFICATION_TIME_PATTERN.test(start)) errors.quietHoursStart = true;
	if (end !== "" && !NOTIFICATION_TIME_PATTERN.test(end)) errors.quietHoursEnd = true;
	if ((start === "") !== (end === "") || (start !== "" && end !== "" && start === end)) errors.quietHoursPair = true;

	return errors;
}

/** Sends only changed fields; security stays enabled even if a legacy value tried to disable it. */
export function buildNotificationSettingsPayload(
	items: readonly SystemSettingItemView[],
	values: NotificationFormValues,
): Record<string, unknown> {
	const original = buildNotificationFormValues(items).notifications;
	const current = values.notifications;
	const payload: Record<string, unknown> = {};
	const known = new Set<string>(MUTABLE_NOTIFICATION_CATEGORIES);
	const categories = [...new Set(current.disabledCategories.map((category) => category.trim()))].filter((category) => known.has(category));
	if (categories.join(",") !== original.disabledCategories.join(",")) {
		payload["notifications.disabledCategories"] = categories;
	}

	for (const field of ["digestWindowMinutes", "channelLimitPerHour"] as const) {
		if (Number(current[field]) !== Number(original[field])) {
			payload[`notifications.${field}`] = Number(current[field]);
		}
	}

	for (const field of ["quietHoursStart", "quietHoursEnd"] as const) {
		if (current[field].trim() !== original[field].trim()) {
			payload[`notifications.${field}`] = current[field].trim();
		}
	}

	return payload;
}

const NOTIFICATION_SETTING_KEY_SET: ReadonlySet<string> = new Set(NOTIFICATION_SETTING_KEYS);

function isNotificationSettingKey(key: string): key is NotificationSettingKey {
	return NOTIFICATION_SETTING_KEY_SET.has(key);
}

export function notificationSettingKeys(items: readonly SystemSettingItemView[]): string[] {
	return items.map((item) => item.key).filter((key) => isNotificationSettingKey(key));
}
