import type { SystemSettingsGrouped } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";

import { notificationDeliverySummary } from "./notification-delivery-summary.utils";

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
