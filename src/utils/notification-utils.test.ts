import { describe, expect, test } from "bun:test";
import type { Notification } from "@reelvault/sdk";
import { getNotificationText } from "@/utils/notification-utils";

function notification(overrides: Partial<Notification>): Notification {
	return {
		id: "n1",
		userId: "admin-1",
		profileId: null,
		type: "resource_alert",
		title: "",
		message: null,
		data: {},
		link: null,
		readAt: null,
		createdAt: new Date("2026-01-01T00:00:00.000Z"),
		updatedAt: new Date("2026-01-01T00:00:00.000Z"),
		...overrides,
	};
}

describe("getNotificationText", () => {
	// The server stores resource alerts with the message key in `title` and the
	// reading in `data.percent`; showing that key verbatim leaked `system.memory_high`
	// into the notification list.
	test.each([
		["system.memory_high", 87.4, "87"],
		["system.memory_critical", 96, "96"],
		["system.disk_low", 91.6, "92"],
	])("translates the %s resource alert", (code, percent, expectedReading) => {
		const { title, body } = getNotificationText(notification({ title: code, data: { percent } }));

		expect(title).not.toContain("system.");
		expect(title).toContain(expectedReading);
		expect(body).toBeNull();
	});

	test("keeps an unknown resource alert code visible instead of hiding it", () => {
		const { title } = getNotificationText(notification({ title: "system.something_new" }));

		expect(title).toBe("system.something_new");
	});

	test("passes human-written titles through unchanged", () => {
		const { title, body } = getNotificationText(
			notification({ type: "bug-report", title: "Playback stutters", message: "Every 30 seconds" }),
		);

		expect(title).toBe("Playback stutters");
		expect(body).toBe("Every 30 seconds");
	});

	test("translates a single library change and keeps the file label", () => {
		const { title, body } = getNotificationText(
			notification({
				type: "library_added",
				title: "notification.library_added",
				data: { libraryTitle: "Movies", change: "added", title: "/media/Movie.mkv" },
			}),
		);

		expect(title).not.toContain("notification.");
		expect(title).toContain("Movies");
		expect(body).toBe("/media/Movie.mkv");
	});

	test("translates library and episode digests with their count and samples", () => {
		const library = getNotificationText(
			notification({
				type: "library_added_digest",
				title: "notification.library_added_digest",
				data: { libraryTitle: "Movies", count: 3, sample: ["A.mkv", "B.mkv"] },
			}),
		);
		const episodes = getNotificationText(
			notification({
				type: "new_episode_digest",
				title: "notification.new_episode_digest",
				data: { showTitle: "Severance", count: 2, sample: ["S02E01", "S02E02"] },
			}),
		);

		expect(library.title).not.toContain("notification.");
		expect(library.body).toContain("3");
		expect(library.body).toContain("A.mkv, B.mkv");
		expect(episodes.title).not.toContain("notification.");
		expect(episodes.body).toContain("2");
		expect(episodes.body).toContain("S02E01, S02E02");
	});

	test("translates the delivery-window digest", () => {
		const { title, body } = getNotificationText(
			notification({
				type: "notification_digest",
				title: "notification.digest",
				data: { count: 4, sample: ["Update", "Backup"] },
			}),
		);

		expect(title).not.toContain("notification.");
		expect(body).toContain("4");
	});

	test("translates backup alerts instead of showing their server keys", () => {
		const failed = getNotificationText(
			notification({
				type: "backup_verification_failed",
				title: "notification.backup_verification_failed",
				data: { fileName: "backup.db", reason: "checksum mismatch" },
			}),
		);
		const stale = getNotificationText(notification({ type: "backup_stale", title: "notification.backup_stale" }));

		expect(failed.title).not.toContain("notification.");
		expect(failed.body).toContain("backup.db");
		expect(stale.title).not.toContain("notification.");
	});

	test("never renders an unknown notification template key verbatim", () => {
		const { title } = getNotificationText(notification({ type: "future_type", title: "notification.future_type" }));

		expect(title).not.toContain("notification.");
	});
});
