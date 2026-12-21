import { describe, expect, test } from "bun:test";

import { matchesUserSettingsSection, userSettingsSections } from "@/pages/user/settings/settings-sections";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

const sections = userSettingsSections();

describe("user settings search", () => {
	test("every section has a translated label and keywords", () => {
		expect(sections.map((section) => section.id)).toEqual(["profile", "general", "playback", "danger"]);
		expect(sections.every((section) => section.label.length > 0 && section.keywords.length > 0)).toBe(true);
	});

	test("an empty query keeps all sections", () => {
		expect(sections.every((section) => matchesUserSettingsSection(section, "  "))).toBe(true);
	});

	test("matches translated labels and keywords case-insensitively", () => {
		const general = sections.find((section) => section.id === "general");
		const danger = sections.find((section) => section.id === "danger");

		expect(general && matchesUserSettingsSection(general, "GENERAL")).toBe(true);
		expect(general && matchesUserSettingsSection(general, "scale")).toBe(true);
		expect(danger && matchesUserSettingsSection(danger, "delete")).toBe(true);
		expect(sections.some((section) => matchesUserSettingsSection(section, "zzz-no-setting"))).toBe(false);
	});
});
