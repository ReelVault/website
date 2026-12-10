import { describe, expect, test } from "bun:test";
import { coreMessages, translateCoreKey } from "../src/utils/translate-core";
import { translateByKey } from "../src/utils/translate-error";

/**
 * The reason codes the server puts on action decisions and resource alerts, in the dotted form it sends.
 * Always-loaded UI resolves them through the small core catalog, so a code the server adds must be listed here
 * and in `translate-core.ts`.
 */
const SERVER_CODES = [
	"permission.denied",
	"play.profile_required",
	"play.no_files",
	"play.unavailable",
	"download.profile_required",
	"download.disabled",
	"download.no_files",
	"download.unavailable",
	"download.cancel_unavailable",
	"download.not_retryable",
	"user.self",
	"user.last_admin",
	"plugin.pinned",
	"plugin.disabled",
	"plugin.incompatible",
	"update.active_streams",
	"update.no_update",
	"update.cancel_unavailable",
];

const RESOURCE_ALERT_CODES = ["system.memory_high", "system.memory_critical", "system.disk_low"];

describe("core message catalog", () => {
	test.each(SERVER_CODES)("translates the server code %s", (code) => {
		const text = translateCoreKey(code);

		expect(text).not.toBe(code);
		expect(text).not.toBe("");
	});

	test.each(RESOURCE_ALERT_CODES)("translates the resource alert %s with its reading", (code) => {
		const text = translateCoreKey(code, { percent: 91 });

		expect(text).not.toBe(code);
		expect(text).toContain("91");
	});

	test("leaves a resource alert untranslated when the reading is missing", () => {
		expect(translateCoreKey("system.memory_high")).toBe("system.memory_high");
	});

	test("returns an unknown code unchanged", () => {
		expect(translateCoreKey("play.something_new")).toBe("play.something_new");
	});

	test("the full catalog resolves every core code to the same text", () => {
		for (const key of Object.keys(coreMessages)) {
			expect(translateByKey(key, { percent: 91 })).toBe(translateCoreKey(key, { percent: 91 }));
		}
	});
});
