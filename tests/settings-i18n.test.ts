import { describe, expect, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";

// The labels are read when the module loads, so the locale is fixed before the import.
overwriteGetLocale(() => "en");
const { getSettingDescription, getSettingLabel } = await import("../src/pages/admin/settings/components/settings-i18n");

describe("labels for the cast, discovery and push settings", () => {
	test.each([
		["cast.enabled", "Chromecast casting"],
		["discovery.enabled", "LAN discovery"],
		["discovery.port", "Discovery port"],
		["notifications.pushEnabled", "Push notifications"],
	])("%s is labelled with its name, not the humanized key", (key, label) => {
		expect(getSettingLabel(key)).toBe(label);
	});

	test("the descriptions say when a change applies", () => {
		expect(getSettingDescription("discovery.enabled")).toBe("Let apps on the local network find this server. Applies after a restart.");
		expect(getSettingDescription("discovery.port")).toBe("UDP port for LAN discovery. Applies after a restart.");
		expect(getSettingDescription("cast.enabled")).toBe(
			"Allow casting playback to Chromecast devices. Turning it off also stops cast links that were already sent.",
		);
	});
});
