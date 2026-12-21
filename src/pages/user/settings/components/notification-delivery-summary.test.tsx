import { describe, expect, test } from "bun:test";

import type { SystemSettingItemView, SystemSettingsGrouped } from "@reelvault/sdk";
import { renderToString } from "react-dom/server";

import { NotificationDeliverySummary } from "@/pages/user/settings/components/notification-delivery-summary";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

function grouped(system: SystemSettingItemView[]): SystemSettingsGrouped {
	return {
		resources: [],
		streaming: [],
		scanning: [],
		downloads: [],
		markers: [],
		trickplay: [],
		images: [],
		workers: [],
		playback_defaults: [],
		system,
		network: [],
	};
}

function setting(key: string, value: unknown): SystemSettingItemView {
	return { key, group: "system", type: typeof value, value, default: value, isCustom: false };
}

describe("notification delivery summary", () => {
	test("renders configured digest and quiet hours as read-only text", () => {
		const html = renderToString(
			<NotificationDeliverySummary
				settings={grouped([
					setting("notifications.digestWindowMinutes", 30),
					setting("notifications.quietHoursStart", "22:00"),
					setting("notifications.quietHoursEnd", "06:00"),
				])}
			/>,
		);

		expect(html).toContain("Digest window: 30 minutes");
		expect(html).toContain("Quiet hours: 22:00-06:00 (server local time)");
	});

	test("renders nothing when both delivery controls are off", () => {
		const html = renderToString(
			<NotificationDeliverySummary
				settings={grouped([
					setting("notifications.digestWindowMinutes", 0),
					setting("notifications.quietHoursStart", ""),
					setting("notifications.quietHoursEnd", ""),
				])}
			/>,
		);

		expect(html).toBe("");
	});
});
