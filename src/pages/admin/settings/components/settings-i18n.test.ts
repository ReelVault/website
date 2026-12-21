import { describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";

// The labels are read when the module loads, so the locale is fixed before the import.
overwriteGetLocale(() => "en");
const { getSettingDescription, getSettingLabel } = await import("@/pages/admin/settings/components/settings-i18n");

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

describe("labels for the host allow-list, plugin role claims and local network trust", () => {
	test("network.allowedHosts is labelled as a host name list", () => {
		expect(getSettingLabel("network.allowedHosts")).toBe("Allowed host names");
		expect(getSettingDescription("network.allowedHosts")).toBe(
			"Host names the server answers to, besides localhost, IP addresses and the public URL. Separate them with commas. Leave empty to turn the host check off.",
		);
	});

	test("auth.pluginRoleClaims says a plugin can only grant the administrator role when it is on", () => {
		expect(getSettingLabel("auth.pluginRoleClaims")).toBe("Plugin sign-in can grant the administrator role");
		expect(getSettingDescription("auth.pluginRoleClaims")).toBe(
			"Off ignores the role a plugin identity provider sends. On lets it promote an existing account to administrator. Turn it on only for providers you trust.",
		);
	});

	test("network.trustLocalNetworks describes the off default", () => {
		expect(getSettingDescription("network.trustLocalNetworks")).toStartWith("Off by default.");
	});
});

describe("backup upload settings", () => {
	test("label the upload cap and explain its default, range and streaming", () => {
		expect(getSettingLabel("system.database.backupUploadEnabled")).toBe("Allow backup upload");
		expect(getSettingLabel("system.database.backupUploadMaxBytes")).toBe("Maximum backup upload size (bytes)");
		expect(getSettingDescription("system.database.backupUploadMaxBytes")).toContain("2147483648 (2 GiB)");
		expect(getSettingDescription("system.database.backupUploadMaxBytes")).toContain("1048576 (1 MiB)");
		expect(getSettingDescription("system.database.backupUploadMaxBytes")).toContain("17179869184 (16 GiB)");
		expect(getSettingDescription("system.database.backupUploadMaxBytes")).toContain("stream straight to disk");
	});
});

describe("unknown setting keys", () => {
	test("use a translated generic label that names the raw server key", () => {
		expect(getSettingLabel("future.featureThreshold")).toBe("Unrecognised setting (future.featureThreshold)");
		expect(getSettingDescription("future.featureThreshold")).toBe("");
	});
});
