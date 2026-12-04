import { describe, expect, test } from "bun:test";
import { ReelVaultError } from "@reelvault/sdk/client";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { lazyTranslateCode, lazyTranslateError, lazyTranslateErrorIfCurrent } from "../src/utils/translate-error-lazy";

overwriteGetLocale(() => "en");

describe("lazy error catalog", () => {
	test("gives a thrown error the fallback after loading the catalog, never its English message", async () => {
		expect(await lazyTranslateError(new Error("boom"), "fallback")).toBe("fallback");
	});

	test("translates server codes and keeps the fallback for unknown ones", async () => {
		expect(await lazyTranslateCode("plugin_load_failed", "fallback")).toBe(m.plugin_load_failed());
		expect(await lazyTranslateCode("totally_unknown_code", "fallback")).toBe("fallback");
	});

	test("drops a translation when the caller is superseded during the import", async () => {
		let current = true;
		const pending = lazyTranslateErrorIfCurrent(new Error("boom"), "fallback", () => current);
		// The catalog is already cached, so flipping the guard here still happens
		// before the helper's post-await re-check.
		current = false;

		expect(await pending).toBeNull();
	});

	test("keeps the translation of a server code while the caller is still current", async () => {
		const coded = new ReelVaultError(400, "Bad Request", { code: "plugin_load_failed" }, "/v1/plugins");

		expect(await lazyTranslateErrorIfCurrent(coded, "fallback", () => true)).toBe(m.plugin_load_failed());
	});
});
