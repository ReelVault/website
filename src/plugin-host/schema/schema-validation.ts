import type { PluginSchemaFieldNode, PluginSchemaNode } from "@reelvault/sdk/plugin";
import { m } from "@/paraglide/messages";
import { evaluateCondition, resolveLabel, type SchemaScope } from "./binding";
import { childLists } from "./schema-defaults";

/** What is wrong with a field's current value: missing required content or a number out of bounds. */
export type SchemaFieldIssue = "required" | "range";

/** A required number must be finite and inside its declared range; other inputs need a non-blank value. */
export function schemaFieldIssue(node: PluginSchemaFieldNode, value: unknown): SchemaFieldIssue | undefined {
	if (node.input === "switch" || node.input === "checkbox") return undefined;

	if (node.input === "number") {
		let numeric = Number.NaN;
		if (typeof value === "number") numeric = value;
		else if (typeof value === "string" && value.trim() !== "") numeric = Number(value);

		if (!Number.isFinite(numeric)) return node.required ? "required" : undefined;
		if (node.min !== undefined && numeric < node.min) return "range";
		if (node.max !== undefined && numeric > node.max) return "range";

		return undefined;
	}

	if (typeof value === "string") return node.required && value.trim() === "" ? "required" : undefined;
	if (typeof value === "boolean") return undefined;
	if (typeof value === "number" || typeof value === "bigint") return undefined;

	return node.required && (value === null || value === undefined) ? "required" : undefined;
}

/** Localized message for a number outside its declared bounds. */
export function rangeFieldMessage(min: number | undefined, max: number | undefined): string {
	if (min !== undefined && max !== undefined) return m.plugins_schema_field_range({ min: String(min), max: String(max) });
	if (min !== undefined) return m.plugins_schema_field_min({ min: String(min) });

	return m.plugins_schema_field_max({ max: String(max) });
}

/** Localized message for one field's validation issue. */
export function fieldIssueMessage(node: PluginSchemaFieldNode, issue: SchemaFieldIssue): string {
	if (issue === "required") return m.plugins_schema_field_required();

	return rangeFieldMessage(node.min, node.max);
}

/** Fields a user can currently change: hidden fields and untaken `if` branches never block a submit. */
export function visibleSchemaFields(nodes: PluginSchemaNode[], scope: SchemaScope): PluginSchemaFieldNode[] {
	const fields: PluginSchemaFieldNode[] = [];
	const walk = (list: PluginSchemaNode[]): void => {
		for (const node of list) {
			if (node.type === "field") {
				if (node.hiddenIf && evaluateCondition(node.hiddenIf, scope)) continue;
				fields.push(node);

				continue;
			}

			if (node.type === "if") {
				const branch = evaluateCondition(node.condition, scope) ? node.content : node.otherwise;
				if (branch) walk(branch);

				continue;
			}

			for (const children of childLists(node)) walk(children);
		}
	};
	walk(nodes);

	return fields;
}

export interface SchemaValidation {
	/** Per-field messages keyed by field name. */
	fieldErrors: Record<string, string>;
	/** Labels of every invalid visible field, in schema order, for the surface alert. */
	invalidLabels: string[];
}

/** Validates every visible field against its descriptor and returns per-field plus summary details. */
export function collectSchemaValidation(nodes: PluginSchemaNode[], scope: SchemaScope): SchemaValidation {
	const fieldErrors: Record<string, string> = {};
	const invalidLabels: string[] = [];

	for (const node of visibleSchemaFields(nodes, scope)) {
		const issue = schemaFieldIssue(node, scope.form[node.name]);
		if (!issue) continue;

		fieldErrors[node.name] = fieldIssueMessage(node, issue);
		invalidLabels.push(resolveLabel(node.label, scope));
	}

	return { fieldErrors, invalidLabels };
}
