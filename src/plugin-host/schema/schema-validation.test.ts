import { describe, expect, test } from "bun:test";

import type { PluginSchemaNode } from "@reelvault/sdk/plugin";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";

import type { SchemaScope } from "./binding";
import { collectSchemaValidation, fieldIssueMessage, schemaFieldIssue } from "./schema-validation";

overwriteGetLocale(() => "en");

const SCOPE = (form: Record<string, unknown>): SchemaScope => ({
	form,
	data: {},
	context: { protocolVersion: 1, pluginId: "fixture", params: {}, locale: "en", theme: "light", apiBaseUrl: "" },
});

describe("plugin schema field validation", () => {
	test("an optional number outside min/max is a range issue, not accepted", () => {
		const node = { type: "field", name: "volume", input: "number", label: "Volume", min: 0, max: 100 } as const;

		expect(schemaFieldIssue(node, 150)).toBe("range");
		expect(schemaFieldIssue(node, -1)).toBe("range");
		expect(schemaFieldIssue(node, 50)).toBeUndefined();
		expect(schemaFieldIssue(node, undefined)).toBeUndefined();
	});

	test("an empty required number is reported as required", () => {
		const node = { type: "field", name: "count", input: "number", label: "Count", required: true, min: 1 } as const;

		expect(schemaFieldIssue(node, "")).toBe("required");
	});

	test("text, textarea and secret fields enforce minLength, maxLength and pattern", () => {
		const constraints = { minLength: 4, maxLength: 8, pattern: { source: "^[a-z]+$", flags: "i" } };
		const text = { type: "field", name: "code", input: "text", label: "Code", ...constraints } as const;
		const textarea = { type: "field", name: "notes", input: "textarea", label: "Notes", ...constraints } as const;
		const secret = { type: "field", name: "token", input: "secret", label: "Token", ...constraints } as const;

		for (const node of [text, textarea, secret]) {
			expect(schemaFieldIssue(node, "abc")).toBe("min_length");
			expect(schemaFieldIssue(node, "abcdefghi")).toBe("max_length");
			expect(schemaFieldIssue(node, "ABC1")).toBe("pattern");
			expect(schemaFieldIssue(node, "Abcd")).toBeUndefined();
			// Optional blank values skip UI guidance; a required blank is still required.
			expect(schemaFieldIssue(node, "")).toBeUndefined();
			expect(schemaFieldIssue({ ...node, required: true }, "  ")).toBe("required");
		}
	});

	test("a malformed pattern is reported as a format issue instead of throwing", () => {
		const node = {
			type: "field",
			name: "code",
			input: "text",
			label: "Code",
			pattern: { source: "([", flags: "" },
		} as const;

		expect(schemaFieldIssue(node, "abc")).toBe("pattern");
	});

	test("fieldIssueMessage localizes text guidance and length bounds", () => {
		const node = {
			type: "field",
			name: "code",
			input: "text",
			label: "Code",
			minLength: 4,
			maxLength: 8,
			pattern: { source: "^[a-z]+$", flags: "" },
		} as const;

		expect(fieldIssueMessage(node, "min_length")).toBe(m.plugins_schema_field_min_length({ min: "4" }));
		expect(fieldIssueMessage(node, "max_length")).toBe(m.plugins_schema_field_max_length({ max: "8" }));
		expect(fieldIssueMessage(node, "pattern")).toBe(m.plugins_schema_field_pattern());
	});

	test("collects per-field errors and labels for visible fields only", () => {
		const nodes: PluginSchemaNode[] = [
			{ type: "field", name: "title", input: "text", label: "Title", required: true },
			{ type: "field", name: "count", input: "number", label: "Count", min: 1, max: 10 },
			{
				type: "if",
				condition: { left: "form.show", op: "eq", right: true },
				content: [{ type: "field", name: "hiddenBlank", input: "text", label: "Hidden", required: true }],
			},
		];

		const result = collectSchemaValidation(nodes, SCOPE({ title: " ", count: 99, show: false }));

		expect(Object.keys(result.fieldErrors).toSorted()).toEqual(["count", "title"]);
		expect(result.fieldErrors.count).toContain("1");
		expect(result.fieldErrors.count).toContain("10");
		expect(result.invalidLabels).toEqual(["Title", "Count"]);
	});
});
