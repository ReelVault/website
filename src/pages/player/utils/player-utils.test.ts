import { describe, expect, test } from "bun:test";
import { isPositionInRanges, isSafeSeek, sessionTerminatedMessage } from "@/pages/player/utils/player-utils";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

describe("player seek utils", () => {
	test("isPositionInRanges checks if a target position falls inside any transcoded range", () => {
		const ranges = [
			{ startTime: 0, endTime: 120 },
			{ startTime: 300, endTime: 450 },
		];

		expect(isPositionInRanges(50, ranges)).toBe(true);
		expect(isPositionInRanges(0, ranges)).toBe(true);
		expect(isPositionInRanges(120, ranges)).toBe(true);
		expect(isPositionInRanges(120.4, ranges)).toBe(true); // within 0.5 tolerance

		expect(isPositionInRanges(200, ranges)).toBe(false);
		expect(isPositionInRanges(500, ranges)).toBe(false);
		expect(isPositionInRanges(10, [])).toBe(false);
	});

	test("isSafeSeek returns true when target is in server transcoded ranges", () => {
		const ranges = [{ startTime: 0, endTime: 100 }];

		// No HTMLVideoElement mock available/needed
		expect(isSafeSeek(50, 0, null, ranges)).toBe(true);
		expect(isSafeSeek(150, 0, null, ranges)).toBe(false);
	});
});

describe("session terminated message", () => {
	test("an administrator stop uses the player's translated message instead of the raw code", () => {
		expect(sessionTerminatedMessage("admin.terminated")).toBe(m.player_stopped_by_server_admin());
		expect(sessionTerminatedMessage("admin.terminated")).not.toBe("admin.terminated");
	});

	test("the HTTP terminated code, a forbidden status code and an absent reason map to the same translated message", () => {
		expect(sessionTerminatedMessage("stream.session_terminated")).toBe(m.player_stopped_by_server_admin());
		expect(sessionTerminatedMessage("forbidden")).toBe(m.player_stopped_by_server_admin());
		expect(sessionTerminatedMessage()).toBe(m.player_stopped_by_server_admin());
	});

	test("known server reasons translate and unknown or free-text reasons never reach the toast", () => {
		expect(sessionTerminatedMessage("inactivity-timeout")).toBe(m.admin_live_end_reason_inactivity_timeout());
		expect(sessionTerminatedMessage("Playback session was terminated")).toBe(m.player_stopped_by_server_admin());
		expect(sessionTerminatedMessage("admin.maintenance")).toBe(m.player_stopped_by_server_admin());
	});
});
