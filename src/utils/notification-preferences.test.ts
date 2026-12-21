import { describe, expect, test } from "bun:test";

import {
	MUTABLE_NOTIFICATION_CATEGORIES,
	parseMutedNotificationTypes,
	setNotificationCategoryMuted,
} from "@/utils/notification-preferences";

describe("notification category preferences", () => {
	test("mute appends a category to the stored notification types", () => {
		expect(setNotificationCategoryMuted("new_episode,library", "playback", true)).toBe("new_episode,library,playback");
	});

	test("unmute removes only the chosen category and keeps unrelated types", () => {
		expect(setNotificationCategoryMuted("new_episode, library, playback", "library", false)).toBe("new_episode,playback");
	});

	test("security is never muted, even when a legacy value contains it", () => {
		expect(setNotificationCategoryMuted("", "security", true)).toBe("");
		expect(setNotificationCategoryMuted("security,library", "security", true)).toBe("library");
		expect(setNotificationCategoryMuted("security,library", "security", false)).toBe("library");
	});

	test("muting twice does not duplicate a category", () => {
		expect(setNotificationCategoryMuted("library", "library", true)).toBe("library");
	});

	test("the mutable categories exclude security and parsing drops blanks", () => {
		expect(MUTABLE_NOTIFICATION_CATEGORIES).toEqual(["library", "playback", "system", "plugins"]);
		expect(parseMutedNotificationTypes(" library, ,library , playback ")).toEqual(["library", "playback"]);
	});
});
