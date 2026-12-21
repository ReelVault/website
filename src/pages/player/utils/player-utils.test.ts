import { describe, expect, test } from "bun:test";

import {
	isPositionInRanges,
	isSafeSeek,
	sessionTerminatedMessage,
	supportsPictureInPicture,
	togglePiP,
} from "@/pages/player/utils/player-utils";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();
registerDomSuite();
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

describe("picture-in-picture feature detection", () => {
	test("is unavailable without both the document flag and the video API", () => {
		Object.defineProperty(document, "pictureInPictureEnabled", { configurable: true, value: false });
		Object.defineProperty(HTMLVideoElement.prototype, "requestPictureInPicture", { configurable: true, value: undefined });

		expect(supportsPictureInPicture()).toBe(false);

		Object.defineProperty(document, "pictureInPictureEnabled", { configurable: true, value: true });
		expect(supportsPictureInPicture()).toBe(false);

		Object.defineProperty(HTMLVideoElement.prototype, "requestPictureInPicture", {
			configurable: true,
			value: () => Promise.resolve({}),
		});
		expect(supportsPictureInPicture()).toBe(true);
	});

	test("togglePiP does nothing instead of calling a missing API", () => {
		Object.defineProperty(document, "pictureInPictureEnabled", { configurable: true, value: false });
		Object.defineProperty(HTMLVideoElement.prototype, "requestPictureInPicture", { configurable: true, value: undefined });
		let requested = false;
		const video = {
			requestPictureInPicture: () => {
				requested = true;

				return Promise.resolve({});
			},
		} as unknown as HTMLVideoElement;

		togglePiP(video);

		expect(requested).toBe(false);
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
