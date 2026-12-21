import { describe, expect, test } from "bun:test";

import { actionAllowed } from "@/pages/admin/_components/action-decision.utils";
import { actionReason } from "@/utils/action-utils";

describe("admin action decisions", () => {
	test("only an explicit allowed true permits the action", () => {
		expect(actionAllowed({ allowed: true })).toBe(true);
		expect(actionAllowed({ allowed: false, code: "permission.denied" })).toBe(false);
	});

	test("a missing decision is a denial", () => {
		expect(actionAllowed(undefined)).toBe(false);
	});

	test("a refusal with a known code shows it translated", () => {
		expect(actionReason({ allowed: false, code: "permission.denied" })).toBe("You don't have permission to do this.");
	});

	test("a refusal with a code outside the catalog falls back instead of showing the raw code", () => {
		expect(actionReason({ allowed: false, code: "auth.user_required" })).toBe("You don't have permission to do this.");
	});

	test("an allowed or missing decision has no reason to show", () => {
		expect(actionReason({ allowed: true })).toBeUndefined();
		expect(actionReason(undefined)).toBeUndefined();
	});
});
