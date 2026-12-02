import type { SystemSettingsGrouped } from "@reelvault/sdk";

function settingValue(settings: SystemSettingsGrouped, key: string): unknown {
	return settings.system.find((item) => item.key === key)?.value;
}

/** Reads the admin-configured delivery controls; it never evaluates quiet hours locally. */
export function notificationDeliverySummary(settings: SystemSettingsGrouped): {
	digestMinutes: number;
	quietHoursStart: string;
	quietHoursEnd: string;
} {
	const digest = Number(settingValue(settings, "notifications.digestWindowMinutes") ?? 0);
	const start = settingValue(settings, "notifications.quietHoursStart");
	const end = settingValue(settings, "notifications.quietHoursEnd");

	return {
		digestMinutes: Number.isFinite(digest) ? digest : 0,
		quietHoursStart: typeof start === "string" ? start : "",
		quietHoursEnd: typeof end === "string" ? end : "",
	};
}
