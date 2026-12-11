import { describe, expect, test } from "bun:test";
import type { ProfilePolicyRuleDefinition } from "@reelvault/sdk";
import { buildRulesPatch, isRuleInactive, selectUpTo, setDraftRule } from "@/pages/admin/profile-policies/profile-policy-rules.utils";

const RESTRICT: ProfilePolicyRuleDefinition = { key: "content.restrictRatings", type: "boolean", default: false, source: "core" };
const ALLOWED: ProfilePolicyRuleDefinition = {
	key: "content.allowedRatings",
	type: "string_array",
	default: [],
	source: "core",
	dependsOn: "content.restrictRatings",
};
const MPA = ["G", "PG", "PG-13", "R", "NC-17"];

describe("policy rules patch", () => {
	test("sends changed values, nulls for dropped keys and nothing for unchanged ones", () => {
		const stored = { "content.restrictRatings": true, "content.allowedRatings": ["G"], "downloads.block": true };
		const draft = { "content.restrictRatings": true, "content.allowedRatings": ["G", "PG"] };

		expect(buildRulesPatch(stored, draft)).toEqual({ "content.allowedRatings": ["G", "PG"], "downloads.block": null });
	});

	test("a stored value of a disabled plugin's rule is kept when the draft still carries it", () => {
		const stored = { "plugin.bedtime.limit": 45 };

		expect(buildRulesPatch(stored, { ...stored, "playback.block": true })).toEqual({ "playback.block": true });
	});

	test("an untouched policy produces an empty patch", () => {
		expect(buildRulesPatch({ "content.allowedRatings": ["G", "PG"] }, { "content.allowedRatings": ["G", "PG"] })).toEqual({});
	});
});

describe("policy rules draft", () => {
	test("setting a rule back to its default removes it from the sparse draft", () => {
		expect(setDraftRule({ "content.restrictRatings": true }, RESTRICT, false)).toEqual({});
		expect(setDraftRule({ "content.allowedRatings": ["G"] }, ALLOWED, [])).toEqual({});
	});

	test("a value other than the default is stored under the rule key", () => {
		expect(setDraftRule({}, ALLOWED, ["G", "PG"])).toEqual({ "content.allowedRatings": ["G", "PG"] });
	});

	test("a rule is inactive while the switch it depends on is off", () => {
		expect(isRuleInactive({}, ALLOWED, [RESTRICT, ALLOWED])).toBe(true);
		expect(isRuleInactive({ "content.restrictRatings": true }, ALLOWED, [RESTRICT, ALLOWED])).toBe(false);
		expect(isRuleInactive({}, RESTRICT, [RESTRICT, ALLOWED])).toBe(false);
	});
});

describe("rating scale shortcut", () => {
	test.each([
		[[], "PG-13", ["G", "PG", "PG-13"]],
		[["G", "PG", "PG-13", "R"], "PG", ["G", "PG"]],
		[["TV-Y", "FSK 6", "R"], "G", ["TV-Y", "FSK 6", "G"]],
		[["TV-Y"], "unknown", ["TV-Y"]],
	])("selecting up to a value from %p with %p gives %p", (selected, value, expected) => {
		expect(selectUpTo(selected, MPA, value)).toEqual(expected);
	});
});
