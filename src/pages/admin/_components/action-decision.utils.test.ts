import { describe, expect, test } from "bun:test";
import { actionReason } from "@/pages/admin/_components/action-decision.utils";

describe("admin action reason", () => {
	test("a refused action with a known reason shows it translated", () => {
		expect(actionReason({ allowed: false, reason: "permission.denied" })).toBe("You don't have permission to do this.");
	});

	test("a refusal without a reason falls back to the generic denial", () => {
		expect(actionReason({ allowed: false })).toBe("You don't have permission to do this.");
	});

	test("a refusal with a code outside the catalog falls back instead of showing the raw code", () => {
		expect(actionReason({ allowed: false, reason: "brand.new_reason" })).toBe("You don't have permission to do this.");
	});

	test("an allowed or missing decision has no reason to show", () => {
		expect(actionReason({ allowed: true, reason: "permission.denied" })).toBeUndefined();
		expect(actionReason(undefined)).toBeUndefined();
	});
});
