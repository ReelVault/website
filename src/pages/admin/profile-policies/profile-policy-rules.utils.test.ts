import { describe, expect, test } from "bun:test";

import type { CorePolicyRuleKey, ProfilePolicyRuleDefinition } from "@reelvault/sdk";
import { CORE_POLICY_RULE_KEYS } from "@reelvault/sdk/common";

import {
	buildRulesPatch,
	isRuleInactive,
	ruleText,
	selectUpTo,
	setDraftRule,
} from "@/pages/admin/profile-policies/profile-policy-rules.utils";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

const RESTRICT: ProfilePolicyRuleDefinition = {
	key: CORE_POLICY_RULE_KEYS.restrictRatings,
	type: "boolean",
	default: false,
	source: "core",
};
const ALLOWED: ProfilePolicyRuleDefinition = {
	key: CORE_POLICY_RULE_KEYS.allowedRatings,
	type: "string_array",
	default: [],
	source: "core",
	dependsOn: CORE_POLICY_RULE_KEYS.restrictRatings,
};
const MPA = ["G", "PG", "PG-13", "R", "NC-17"];

describe("policy rules patch", () => {
	test("sends changed values, nulls for dropped keys and nothing for unchanged ones", () => {
		const stored = {
			[CORE_POLICY_RULE_KEYS.restrictRatings]: true,
			[CORE_POLICY_RULE_KEYS.allowedRatings]: ["G"],
			[CORE_POLICY_RULE_KEYS.blockDownloads]: true,
		};
		const draft = { [CORE_POLICY_RULE_KEYS.restrictRatings]: true, [CORE_POLICY_RULE_KEYS.allowedRatings]: ["G", "PG"] };

		expect(buildRulesPatch(stored, draft)).toEqual({
			[CORE_POLICY_RULE_KEYS.allowedRatings]: ["G", "PG"],
			[CORE_POLICY_RULE_KEYS.blockDownloads]: null,
		});
	});

	test("a stored value of a disabled plugin's rule is kept when the draft still carries it", () => {
		const stored = { "plugin.bedtime.limit": 45 };

		expect(buildRulesPatch(stored, { ...stored, [CORE_POLICY_RULE_KEYS.blockPlayback]: true })).toEqual({
			[CORE_POLICY_RULE_KEYS.blockPlayback]: true,
		});
	});

	test("an untouched policy produces an empty patch", () => {
		expect(
			buildRulesPatch({ [CORE_POLICY_RULE_KEYS.allowedRatings]: ["G", "PG"] }, { [CORE_POLICY_RULE_KEYS.allowedRatings]: ["G", "PG"] }),
		).toEqual({});
	});
});

describe("policy rules draft", () => {
	test("setting a rule back to its default removes it from the sparse draft", () => {
		expect(setDraftRule({ [CORE_POLICY_RULE_KEYS.restrictRatings]: true }, RESTRICT, false)).toEqual({});
		expect(setDraftRule({ [CORE_POLICY_RULE_KEYS.allowedRatings]: ["G"] }, ALLOWED, [])).toEqual({});
	});

	test("a value other than the default is stored under the rule key", () => {
		expect(setDraftRule({}, ALLOWED, ["G", "PG"])).toEqual({ [CORE_POLICY_RULE_KEYS.allowedRatings]: ["G", "PG"] });
	});

	test("a rule is inactive while the switch it depends on is off", () => {
		expect(isRuleInactive({}, ALLOWED, [RESTRICT, ALLOWED])).toBe(true);
		expect(isRuleInactive({ [CORE_POLICY_RULE_KEYS.restrictRatings]: true }, ALLOWED, [RESTRICT, ALLOWED])).toBe(false);
		expect(isRuleInactive({}, RESTRICT, [RESTRICT, ALLOWED])).toBe(false);
	});
});

describe("core policy rule keys", () => {
	// Every SDK core key must have editor text; a key added to the SDK without a label here
	// (and in CORE_RULE_TEXT, which fails compilation) must not silently render as its raw key.
	const EXPECTED_LABELS = {
		[CORE_POLICY_RULE_KEYS.restrictRatings]: "Limit content by rating",
		[CORE_POLICY_RULE_KEYS.allowedRatings]: "Allowed ratings",
		[CORE_POLICY_RULE_KEYS.includeUnrated]: "Show unrated titles",
		[CORE_POLICY_RULE_KEYS.blockPlayback]: "Block playback",
		[CORE_POLICY_RULE_KEYS.blockDownloads]: "Block downloads",
		[CORE_POLICY_RULE_KEYS.blockProfileCreation]: "Block profile creation",
		[CORE_POLICY_RULE_KEYS.lockSwitching]: "Lock profile switching",
	} satisfies Record<CorePolicyRuleKey, string>;

	test("every SDK core key is handled by the policy editor with its translated label", () => {
		expect(Object.keys(EXPECTED_LABELS).toSorted()).toEqual(Object.values(CORE_POLICY_RULE_KEYS).toSorted());

		for (const [key, label] of Object.entries(EXPECTED_LABELS)) {
			const text = ruleText({ key, type: "boolean", default: false, source: "core" });

			expect(text.label).toBe(label);
			expect(text.label).not.toBe(key);
			expect(text.description).toBeTruthy();
		}
	});

	test("a plugin rule keeps its own text and an unknown rule falls back to its key", () => {
		expect(
			ruleText({
				key: "plugin.bedtime.limit",
				type: "number",
				default: 0,
				source: "plugin.bedtime",
				label: "Bedtime",
				description: "Lights out",
			}),
		).toEqual({ label: "Bedtime", description: "Lights out" });
		expect(ruleText({ key: "plugin.bedtime.limit", type: "number", default: 0, source: "plugin.bedtime" })).toEqual({
			label: "plugin.bedtime.limit",
		});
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
