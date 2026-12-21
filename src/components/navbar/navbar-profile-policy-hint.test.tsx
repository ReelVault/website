import { describe, expect, test } from "bun:test";

import { CORE_POLICY_RULE_KEYS } from "@reelvault/sdk/common";
import { renderToString } from "react-dom/server";

import { NavbarProfilePolicyHint } from "@/components/navbar/navbar-profile-policy-hint";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

// The hint intentionally names only these core keys; the remaining SDK core keys
// (allowedRatings, includeUnrated, lockSwitching) have no hint note. Adding a core
// key to the SDK breaks the coverage test below until a hint decision is made.
const HINTED_KEYS = {
	[CORE_POLICY_RULE_KEYS.restrictRatings]: "Ratings limited",
	[CORE_POLICY_RULE_KEYS.blockPlayback]: "Playback blocked",
	[CORE_POLICY_RULE_KEYS.blockDownloads]: "Downloads blocked",
	[CORE_POLICY_RULE_KEYS.blockProfileCreation]: "New profiles blocked",
} as const;

describe("navbar profile policy hint", () => {
	test("a bootstrap policy renders its name and the facts its rules switch on", () => {
		const html = renderToString(
			<NavbarProfilePolicyHint
				policy={{
					id: "policy-kids",
					name: "Kids",
					rules: {
						[CORE_POLICY_RULE_KEYS.restrictRatings]: true,
						[CORE_POLICY_RULE_KEYS.allowedRatings]: ["G", "PG"],
						[CORE_POLICY_RULE_KEYS.blockPlayback]: true,
						[CORE_POLICY_RULE_KEYS.blockDownloads]: true,
						[CORE_POLICY_RULE_KEYS.blockProfileCreation]: true,
						[CORE_POLICY_RULE_KEYS.lockSwitching]: true,
					},
				}}
			/>,
		);

		expect(html).toContain("Kids");
		expect(html).toContain("Ratings limited");
		expect(html).toContain("Playback blocked");
		expect(html).toContain("Downloads blocked");
		expect(html).toContain("New profiles blocked");
	});

	test("a policy that only blocks downloads names just that fact", () => {
		const html = renderToString(
			<NavbarProfilePolicyHint
				policy={{
					id: "policy-1",
					name: "No downloads",
					rules: { [CORE_POLICY_RULE_KEYS.blockDownloads]: true, [CORE_POLICY_RULE_KEYS.blockPlayback]: false },
				}}
			/>,
		);

		expect(html).toContain("Downloads blocked");
		expect(html).not.toContain("Playback blocked");
		expect(html).not.toContain("Ratings limited");
	});

	test("every hinted key is an SDK core key and every other SDK core key adds no note", () => {
		const sdkKeys = Object.values(CORE_POLICY_RULE_KEYS);
		const sdkKeyStrings: readonly string[] = sdkKeys;
		const hintedKeys = Object.keys(HINTED_KEYS);

		for (const key of hintedKeys) expect(sdkKeyStrings).toContain(key);

		for (const [key, note] of Object.entries(HINTED_KEYS)) {
			const html = renderToString(<NavbarProfilePolicyHint policy={{ id: "policy-1", name: "P", rules: { [key]: true } }} />);

			expect(html).toContain(note);
		}

		// Pin the exact no-note set: a core key added to the SDK fails here until a hint decision is made for it.
		const unhintedKeys = sdkKeys.filter((candidate) => !(candidate in HINTED_KEYS));
		expect(unhintedKeys.toSorted()).toEqual(
			[CORE_POLICY_RULE_KEYS.allowedRatings, CORE_POLICY_RULE_KEYS.includeUnrated, CORE_POLICY_RULE_KEYS.lockSwitching].toSorted(),
		);

		for (const key of unhintedKeys) {
			const html = renderToString(<NavbarProfilePolicyHint policy={{ id: "policy-1", name: "P", rules: { [key]: true } }} />);

			for (const note of Object.values(HINTED_KEYS)) expect(html).not.toContain(note);
		}
	});

	test("an unrestricted profile renders no hint", () => {
		expect(renderToString(<NavbarProfilePolicyHint policy={null} />)).toBe("");
		expect(
			renderToString(
				<NavbarProfilePolicyHint policy={{ id: null, name: null, rules: { [CORE_POLICY_RULE_KEYS.blockPlayback]: false } }} />,
			),
		).toBe("");
	});
});
