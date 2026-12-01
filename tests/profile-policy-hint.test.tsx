import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { NavbarProfilePolicyHint } from "@/components/navbar/navbar-profile-policy-hint";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

describe("navbar profile policy hint", () => {
	test("a bootstrap policy renders its name and the facts its rules switch on", () => {
		const html = renderToString(
			<NavbarProfilePolicyHint
				policy={{
					id: "policy-kids",
					name: "Kids",
					rules: {
						"content.restrictRatings": true,
						"content.allowedRatings": ["G", "PG"],
						"playback.block": true,
						"downloads.block": true,
						"profiles.blockCreation": true,
						"profiles.lockSwitching": true,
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
				policy={{ id: "policy-1", name: "No downloads", rules: { "downloads.block": true, "playback.block": false } }}
			/>,
		);

		expect(html).toContain("Downloads blocked");
		expect(html).not.toContain("Playback blocked");
		expect(html).not.toContain("Ratings limited");
	});

	test("an unrestricted profile renders no hint", () => {
		expect(renderToString(<NavbarProfilePolicyHint policy={null} />)).toBe("");
		expect(renderToString(<NavbarProfilePolicyHint policy={{ id: null, name: null, rules: { "playback.block": false } }} />)).toBe("");
	});
});
