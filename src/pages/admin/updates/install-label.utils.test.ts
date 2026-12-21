import { describe, expect, test } from "bun:test";

import { installLabelText } from "@/pages/admin/updates/install-label.utils";
import { overwriteGetLocale } from "@/paraglide/runtime";

// Deterministic locale for the message lookups the helper module makes.
overwriteGetLocale(() => "en");

describe("update install label", () => {
	test("offers the version to install when an update is available", () => {
		expect(installLabelText(true, true, "1.5.0", "1.4.0")).toBe("Install 1.5.0");
	});

	test("says up to date only when the installed version is reported", () => {
		expect(installLabelText(false, true, "1.4.0", "1.4.0")).toBe("Up to date");
	});

	test("says the version is unknown, never up to date, when the installed version is missing", () => {
		expect(installLabelText(false, true, "1.4.0", null)).toBe("Version unknown");
		expect(installLabelText(false, true, "1.4.0", undefined)).toBe("Version unknown");
		expect(installLabelText(false, true, "1.4.0", "")).toBe("Version unknown");
	});

	test("says release information is unavailable when no release is known", () => {
		expect(installLabelText(false, false, undefined, "1.4.0")).toBe("Release information unavailable");
	});
});
