import type { SystemSettingsGrouped } from "@reelvault/sdk";
import { m } from "@/paraglide/messages";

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

/** Read-only explanation of the server's digest and quiet-hours configuration. */
export function NotificationDeliverySummary({ settings }: { settings?: SystemSettingsGrouped }) {
	if (!settings) return null;

	const { digestMinutes, quietHoursStart, quietHoursEnd } = notificationDeliverySummary(settings);
	const lines: string[] = [];
	if (digestMinutes > 0) lines.push(m.settings_notifications_digest_summary({ minutes: digestMinutes }));
	if (quietHoursStart !== "" && quietHoursEnd !== "") {
		lines.push(m.settings_notifications_quiet_hours_summary({ start: quietHoursStart, end: quietHoursEnd }));
	}
	if (lines.length === 0) return null;

	return (
		<div className="text-muted-foreground flex flex-col gap-1 text-xs">
			{lines.map((line) => (
				<p key={line}>{line}</p>
			))}
		</div>
	);
}
