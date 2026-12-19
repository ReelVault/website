import { m } from "@/paraglide/messages";

/** Lazy message thunks: evaluated on first accessor use, then frozen — importing a slice runs no `m.*` calls. */
export interface SettingTranslation {
	label: string | (() => string);
	description: string | (() => string);
	options?: Record<string, string | (() => string)>;
}

const registeredTranslations = new Map<string, SettingTranslation>();

/** Registers one tab's slice (see settings-i18n-<tab>.ts); re-registering a key replaces its translation. */
export function registerSettingTranslations(translations: Record<string, SettingTranslation>): void {
	for (const [key, translation] of Object.entries(translations)) {
		registeredTranslations.set(key, translation);
	}
}

const CAMEL_CASE_BOUNDARY = /([a-z0-9])([A-Z])/g;
const SEPARATORS = /[_-]+/g;
const FIRST_CHARACTER = /^./;

/** Last-resort label for an unknown option value: `completionThreshold` → "Completion threshold". */
function humanizeKey(key: string): string {
	const leaf = key.split(".").at(-1) ?? key;

	return leaf
		.replace(CAMEL_CASE_BOUNDARY, "$1 $2")
		.replace(SEPARATORS, " ")
		.trim()
		.replace(FIRST_CHARACTER, (character) => character.toUpperCase());
}

const resolvedMessages = new WeakMap<() => string, string>();

function resolveMessage(value: string | (() => string)): string {
	if (typeof value === "string") return value;

	const cached = resolvedMessages.get(value);
	if (cached !== undefined) return cached;

	const resolved = value();
	resolvedMessages.set(value, resolved);

	return resolved;
}

export function getSettingLabel(key: string): string {
	const label = registeredTranslations.get(key)?.label;

	return label === undefined ? m.admin_settings_unknown_setting_label({ key }) : resolveMessage(label);
}

export function getSettingDescription(key: string): string {
	const description = registeredTranslations.get(key)?.description;

	return description === undefined ? "" : resolveMessage(description);
}

export function getSettingOptionLabel(key: string, optionValue: string): string {
	const option = registeredTranslations.get(key)?.options?.[optionValue];

	return option === undefined ? humanizeKey(optionValue) : resolveMessage(option);
}
