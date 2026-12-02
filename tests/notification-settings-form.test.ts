import { describe, expect, test } from "bun:test";
import type { SystemSettingItemView } from "@reelvault/sdk";
import {
	buildNotificationFormValues,
	buildNotificationSettingsPayload,
	NOTIFICATION_SETTING_KEYS,
	notificationSettingKeys,
	validateNotificationSettings,
} from "@/pages/admin/settings/components/notification-settings-form.utils";

function item(key: string, value: unknown, overrides: Partial<SystemSettingItemView> = {}): SystemSettingItemView {
	return { key, group: "system", type: typeof value, value, default: value, isCustom: false, ...overrides };
}

function notificationItems(): SystemSettingItemView[] {
	return [
		item("notifications.disabledCategories", [], { type: "string_array", default: [] }),
		item("notifications.digestWindowMinutes", 0, { type: "number", default: 0, min: 0, max: 1440 }),
		item("notifications.quietHoursStart", "", { type: "string", default: "" }),
		item("notifications.quietHoursEnd", "", { type: "string", default: "" }),
		item("notifications.channelLimitPerHour", 0, { type: "number", default: 0, min: 0, max: 1000 }),
	];
}

describe("notification settings admin form", () => {
	test("sends every changed delivery field in the server's key and value shape", () => {
		const items = notificationItems();
		const values = buildNotificationFormValues(items);
		values.notifications.disabledCategories = ["playback"];
		values.notifications.digestWindowMinutes = "45";
		values.notifications.quietHoursStart = "22:00";
		values.notifications.quietHoursEnd = "06:00";
		values.notifications.channelLimitPerHour = "12";

		expect(buildNotificationSettingsPayload(items, values)).toEqual({
			"notifications.disabledCategories": ["playback"],
			"notifications.digestWindowMinutes": 45,
			"notifications.quietHoursStart": "22:00",
			"notifications.quietHoursEnd": "06:00",
			"notifications.channelLimitPerHour": 12,
		});
	});

	test("sends an empty payload and drops security from a legacy disabled list when nothing changed", () => {
		const items = notificationItems();
		const values = buildNotificationFormValues(items);
		values.notifications.disabledCategories = ["security"];

		expect(buildNotificationSettingsPayload(items, values)).toEqual({});
	});

	test("rejects a malformed time and mismatched quiet-hour bounds", () => {
		const items = notificationItems();
		const values = buildNotificationFormValues(items);
		values.notifications.quietHoursStart = "25:00";
		values.notifications.quietHoursEnd = "6:00";

		expect(validateNotificationSettings(values, items)).toEqual({ quietHoursStart: true, quietHoursEnd: true });
	});

	test("rejects one-sided and equal quiet-hour times", () => {
		const items = notificationItems();
		const values = buildNotificationFormValues(items);
		values.notifications.quietHoursStart = "22:00";
		values.notifications.quietHoursEnd = "22:00";

		expect(validateNotificationSettings(values, items)).toEqual({ quietHoursPair: true });

		values.notifications.quietHoursEnd = "";
		expect(validateNotificationSettings(values, items)).toEqual({ quietHoursPair: true });
	});

	test("accepts empty quiet hours and rejects numbers beyond the server bounds", () => {
		const items = notificationItems();
		const values = buildNotificationFormValues(items);
		expect(validateNotificationSettings(values, items)).toEqual({});

		values.notifications.digestWindowMinutes = "1441";
		values.notifications.channelLimitPerHour = "-1";
		expect(validateNotificationSettings(values, items)).toEqual({
			digestWindowMinutes: true,
			channelLimitPerHour: true,
		});
	});

	test("reset targets only the notification settings keys", () => {
		const items = [...notificationItems(), item("ffmpeg.crf", 23)];

		expect(notificationSettingKeys(items)).toEqual([...NOTIFICATION_SETTING_KEYS]);
	});
});
