import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { NavbarProfilePolicyHint } from "@/components/navbar/navbar-profile-policy-hint";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

describe("navbar profile policy hint", () => {
	test("a bootstrap policy with a ceiling and blocks renders a badge and its facts", () => {
		const html = renderToString(
			<NavbarProfilePolicyHint profile={{ ratingCeiling: "PG", blockPlayback: true, blockProfileCreation: true }} />,
		);

		expect(html).toContain("Restricted");
		expect(html).toContain("Rating limit: PG");
		expect(html).toContain("Playback blocked");
		expect(html).toContain("New profiles blocked");
		expect(html).toContain("Limits for this profile are enforced by the server.");
	});

	test("a ceiling-only restriction names just the rating", () => {
		const html = renderToString(<NavbarProfilePolicyHint profile={{ ratingCeiling: "TV-14" }} />);

		expect(html).toContain("Rating limit: TV-14");
		expect(html).not.toContain("Playback blocked");
	});

	test("profiles without a restriction render no hint", () => {
		expect(renderToString(<NavbarProfilePolicyHint profile={null} />)).toBe("");
		expect(renderToString(<NavbarProfilePolicyHint profile={{}} />)).toBe("");
		expect(renderToString(<NavbarProfilePolicyHint profile={{ ratingCeiling: null, blockPlayback: false }} />)).toBe("");
		expect(renderToString(<NavbarProfilePolicyHint profile={{ ratingCeiling: "unrestricted" }} />)).toBe("");
	});
});
