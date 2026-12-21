import type { PluginSchemaFieldNode, PluginSchemaNode } from "@reelvault/sdk/plugin";

import { m } from "@/paraglide/messages";
import { isRecord } from "@/utils/type-guards";

import { evaluateCondition, resolveLabel, type SchemaScope } from "./binding";
import { childLists } from "./schema-defaults";

/** What is wrong with a field's current value: missing required content, a number out of bounds or text guidance. */
export type SchemaFieldIssue = "required" | "range" | "min_length" | "max_length" | "pattern";

interface SchemaFieldConstraints {
	minLength?: number | undefined;
	maxLength?: number | undefined;
	pattern?: { source: string; flags: string } | undefined;
}

function fieldConstraints(node: PluginSchemaFieldNode): SchemaFieldConstraints {
	if (!isRecord(node)) return {};
	const constraints: SchemaFieldConstraints = {};
	if (typeof node.minLength === "number") constraints.minLength = node.minLength;
	if (typeof node.maxLength === "number") constraints.maxLength = node.maxLength;
	if (isRecord(node.pattern) && typeof node.pattern.source === "string" && typeof node.pattern.flags === "string") {
		constraints.pattern = { source: node.pattern.source, flags: node.pattern.flags };
	}

	return constraints;
}

function guidedStringInput(node: PluginSchemaFieldNode): boolean {
	return node.input === "text" || node.input === "textarea" || node.input === "secret";
}

function patternMatches(value: string, pattern: { source: string; flags: string }): boolean {
	try {
		const flags = pattern.flags.replaceAll("g", "").replaceAll("y", "");

		return new RegExp(pattern.source, flags).test(value);
	} catch {
		return false;
	}
}

function stringConstraintIssue(node: PluginSchemaFieldNode, value: string): SchemaFieldIssue | undefined {
	if (value.trim() === "") return node.required ? "required" : undefined;
	const { minLength, maxLength, pattern } = fieldConstraints(node);
	if (minLength !== undefined && value.length < minLength) return "min_length";
	if (maxLength !== undefined && value.length > maxLength) return "max_length";
	if (pattern && !patternMatches(value, pattern)) return "pattern";

	return undefined;
}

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

	if (typeof value === "string") {
		if (guidedStringInput(node)) return stringConstraintIssue(node, value);

		return node.required && value.trim() === "" ? "required" : undefined;
	}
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
	if (issue === "range") return rangeFieldMessage(node.min, node.max);
	const { minLength, maxLength } = fieldConstraints(node);
	if (issue === "min_length") return m.plugins_schema_field_min_length({ min: String(minLength ?? 0) });
	if (issue === "max_length") return m.plugins_schema_field_max_length({ max: String(maxLength ?? 0) });

	return m.plugins_schema_field_pattern();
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
