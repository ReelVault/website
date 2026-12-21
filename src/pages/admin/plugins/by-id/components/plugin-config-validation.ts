import type { PluginConfigDetails } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";

type PluginConfigField = PluginConfigDetails["fields"][number];

type PluginConfigFieldErrors = Record<string, string>;

function isBlank(value: unknown): boolean {
	return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
}

function patternMatches(value: string, source: string, flags: string): boolean {
	try {
		const pattern = new RegExp(source, flags.replace(/[gy]/g, ""));

		return pattern.test(value);
	} catch {
		return false;
	}
}

function numberError(field: PluginConfigField, value: number): string | undefined {
	const { min, max } = field;
	if (min !== undefined && max !== undefined && (value < min || value > max)) {
		return m.plugins_schema_field_range({ min: String(min), max: String(max) });
	}
	if (min !== undefined && value < min) return m.plugins_schema_field_min({ min: String(min) });
	if (max !== undefined && value > max) return m.plugins_schema_field_max({ max: String(max) });

	return undefined;
}

function stringError(field: PluginConfigField, value: unknown): string | undefined {
	if (typeof value !== "string") return m.admin_plugins_config_field_error();
	if (field.minLength !== undefined && value.length < field.minLength) {
		return m.plugins_schema_field_min_length({ min: String(field.minLength) });
	}
	if (field.maxLength !== undefined && value.length > field.maxLength) {
		return m.plugins_schema_field_max_length({ max: String(field.maxLength) });
	}
	if (field.pattern && !patternMatches(value, field.pattern.source, field.pattern.flags)) {
		return m.plugins_schema_field_pattern();
	}

	return undefined;
}

function parsedNumber(value: unknown): number | undefined {
	if (typeof value === "number") return value;
	if (typeof value === "string" && value.trim() !== "") return Number(value);

	return undefined;
}

function numberFieldError(field: PluginConfigField, value: unknown): string | undefined {
	const numeric = parsedNumber(value);
	if (numeric === undefined || !Number.isFinite(numeric)) return m.admin_settings_number_invalid();

	return numberError(field, numeric);
}

/** Mirrors the SDK config descriptor validation in the admin form before the save request. */
export function validatePluginConfigFields(
	fields: readonly PluginConfigField[],
	values: Readonly<Record<string, unknown>>,
): PluginConfigFieldErrors {
	const errors: PluginConfigFieldErrors = {};

	for (const field of fields) {
		const value = values[field.name];
		// A stored secret left blank in the form keeps its server-side value.
		if (field.type === "secret" && field.hasValue && value === undefined) continue;

		if (isBlank(value)) {
			if (field.required) errors[field.name] = m.plugins_schema_field_required();

			continue;
		}

		let error: string | undefined;
		if (field.type === "string" || field.type === "secret") {
			error = stringError(field, value);
		} else if (field.type === "number") {
			error = numberFieldError(field, value);
		} else if (field.type === "boolean" && field.required && typeof value !== "boolean") {
			error = m.plugins_schema_field_required();
		}

		if (error !== undefined) errors[field.name] = error;
	}

	return errors;
}
