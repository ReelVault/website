import { afterEach, beforeAll, beforeEach, describe, expect, spyOn, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The settings export uses the shared download helper: attached anchor, deferred revoke. */

ensureDom();
overwriteGetLocale(() => "en");

const { downloadSettingsExport } = await import("./settings-import");

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
let createdBlobs: Blob[] = [];
let revokedUrls: string[] = [];
let clickedLinks: Array<{ href: string; download: string; connected: boolean }> = [];
let clickSpy: { mockRestore: () => void } | undefined;

const nextTask = () =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});

beforeAll(() => {
	ensureDom();
});

beforeEach(() => {
	createdBlobs = [];
	revokedUrls = [];
	clickedLinks = [];

	Object.defineProperty(URL, "createObjectURL", {
		configurable: true,
		writable: true,
		value: (blob: Blob) => {
			createdBlobs.push(blob);

			return "blob:settings-export";
		},
	});
	Object.defineProperty(URL, "revokeObjectURL", {
		configurable: true,
		writable: true,
		value: (url: string) => {
			revokedUrls.push(url);
		},
	});
	clickSpy = spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
		clickedLinks.push({ href: this.href, download: this.download, connected: this.isConnected });
	});
});

afterEach(async () => {
	await nextTask();
	clickSpy?.mockRestore();
});

registerDomSuite(() => {
	if (originalCreateObjectURL) Object.defineProperty(URL, "createObjectURL", originalCreateObjectURL);
	else Reflect.deleteProperty(URL, "createObjectURL");
	if (originalRevokeObjectURL) Object.defineProperty(URL, "revokeObjectURL", originalRevokeObjectURL);
	else Reflect.deleteProperty(URL, "revokeObjectURL");
});

describe("downloadSettingsExport", () => {
	test("saves the exported settings through an attached anchor and revokes the URL after the click task", async () => {
		await downloadSettingsExport(() => Promise.resolve({ format: "reelvault.settings", formatVersion: 1, settings: { a: 1 } }));

		expect(clickedLinks).toEqual([{ href: "blob:settings-export", download: "reelvault-settings.json", connected: true }]);
		expect(createdBlobs[0]?.type.startsWith("application/json")).toBe(true);
		expect(await createdBlobs[0]?.text()).toBe(
			'{\n  "format": "reelvault.settings",\n  "formatVersion": 1,\n  "settings": {\n    "a": 1\n  }\n}\n',
		);
		expect(revokedUrls).toEqual([]);

		await nextTask();

		expect(revokedUrls).toEqual(["blob:settings-export"]);
	});
});
