import { describe, expect, test } from "bun:test";
import type { ResourceActions } from "@reelvault/sdk";
import { actionDecision, actionReason, isActionAllowed } from "@/utils/action-utils";

const ALLOWED: ResourceActions = {
	play: { allowed: true },
	download: { allowed: true },
	edit: { allowed: true },
	delete: { allowed: true },
	refresh: { allowed: true },
	identify: { allowed: true },
	manage: { allowed: true },
};

const REGULAR_USER: ResourceActions = {
	play: { allowed: false, reason: "play.no_files" },
	download: { allowed: false, reason: "download.disabled" },
	edit: { allowed: false, reason: "permission.denied" },
	delete: { allowed: false, reason: "permission.denied" },
	refresh: { allowed: false, reason: "permission.denied" },
	identify: { allowed: false, reason: "permission.denied" },
	manage: { allowed: false, reason: "permission.denied" },
};

describe("server-owned details actions", () => {
	test("an admin decision allows every details action", () => {
		for (const name of ["play", "download", "edit", "delete", "refresh", "identify", "manage"] as const) {
			expect(isActionAllowed(ALLOWED, name)).toBe(true);
		}
	});

	test("play is disabled with a translated reason when the title has no files", () => {
		const play = actionDecision(REGULAR_USER, "play");
		expect(play?.allowed).toBe(false);
		expect(actionReason(play)).toBe("No media files");
	});

	test("download is disabled with a translated reason when the capability is off", () => {
		const download = actionDecision(REGULAR_USER, "download");
		expect(download?.allowed).toBe(false);
		expect(actionReason(download)).toBe("Downloads are turned off on this server.");
	});

	test("edit and delete are hidden for a regular user", () => {
		expect(isActionAllowed(REGULAR_USER, "edit")).toBe(false);
		expect(isActionAllowed(REGULAR_USER, "delete")).toBe(false);
		expect(isActionAllowed(REGULAR_USER, "refresh")).toBe(false);
	});

	test("a refusal without a reason explains itself with the generic denial", () => {
		expect(actionReason({ allowed: false })).toBe("You don't have permission to do this.");
	});

	test("a refusal with a code outside the core catalog falls back instead of showing the raw code", () => {
		expect(actionReason({ allowed: false, reason: "play.brand_new_reason" })).toBe("You don't have permission to do this.");
	});

	test("an allowed or missing decision has no reason to show", () => {
		expect(actionReason({ allowed: true, reason: "play.no_files" })).toBeUndefined();
		expect(actionReason(undefined)).toBeUndefined();
	});

	test("a missing action is never treated as allowed", () => {
		expect(isActionAllowed(undefined, "play")).toBe(false);
		expect(isActionAllowed({}, "download")).toBe(false);
		expect(actionDecision({}, "edit")).toBeUndefined();
	});
});
