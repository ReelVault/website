import { describe, expect, test } from "bun:test";
import type { PluginSchemaNode } from "@reelvault/sdk/plugin";
import { overwriteGetLocale } from "@/paraglide/runtime";
import type { SchemaScope } from "./binding";
import { collectSchemaValidation, schemaFieldIssue } from "./schema-validation";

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
