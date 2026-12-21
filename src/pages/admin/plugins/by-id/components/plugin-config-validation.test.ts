import { describe, expect, test } from "bun:test";

import type { PluginConfigDetails } from "@reelvault/sdk";

import { validatePluginConfigFields } from "@/pages/admin/plugins/by-id/components/plugin-config-validation";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

type Field = PluginConfigDetails["fields"][number];

function field(name: string, overrides: Partial<Field> = {}): Field {
	const descriptor: Field = { name, type: "string", label: name, ...overrides };

	return descriptor;
}

describe("plugin config field validation", () => {
	test("requires a missing or blank required field and accepts an optional blank field", () => {
		const errors = validatePluginConfigFields([field("token", { required: true }), field("note", { required: false })], { note: "   " });

		expect(errors).toEqual({ token: "This field is required." });
	});

	test("a required secret with a stored value left blank is valid; a new required secret is not", () => {
		const stored = field("apiKey", { type: "secret", required: true, hasValue: true });
		const fresh = field("newKey", { type: "secret", required: true });

		expect(validatePluginConfigFields([stored, fresh], {})).toEqual({ newKey: "This field is required." });
		expect(validatePluginConfigFields([stored, fresh], { newKey: "value" })).toEqual({});
	});

	test("enforces string minLength, maxLength and pattern inclusive bounds", () => {
		const descriptor = field("code", { minLength: 4, maxLength: 8, pattern: { source: "^[a-z]+$", flags: "" } });

		expect(validatePluginConfigFields([descriptor], { code: "abc" })).toEqual({ code: "Enter at least 4 characters." });
		expect(validatePluginConfigFields([descriptor], { code: "abcdefghi" })).toEqual({ code: "Enter at most 8 characters." });
		expect(validatePluginConfigFields([descriptor], { code: "ABCD" })).toEqual({ code: "Enter a value in the expected format." });
		expect(validatePluginConfigFields([descriptor], { code: "abcd" })).toEqual({});
		expect(validatePluginConfigFields([descriptor], { code: "abcdefgh" })).toEqual({});
	});

	test("enforces number min and max inclusive bounds and rejects non-numeric values", () => {
		const descriptor = field("count", { type: "number", min: 1, max: 10 });

		expect(validatePluginConfigFields([descriptor], { count: 0 })).toEqual({ count: "Enter a value between 1 and 10." });
		expect(validatePluginConfigFields([descriptor], { count: 11 })).toEqual({ count: "Enter a value between 1 and 10." });
		expect(validatePluginConfigFields([descriptor], { count: 1 })).toEqual({});
		expect(validatePluginConfigFields([descriptor], { count: 10 })).toEqual({});
		expect(validatePluginConfigFields([descriptor], { count: "not a number" })).toEqual({
			count: "Enter a valid number.",
		});
	});

	test("an optional empty string is unset and a required blank number is required", () => {
		expect(validatePluginConfigFields([field("optional", { minLength: 5 })], { optional: "" })).toEqual({});
		expect(validatePluginConfigFields([field("required", { type: "number", required: true })], { required: "" })).toEqual({
			required: "This field is required.",
		});
	});
});
