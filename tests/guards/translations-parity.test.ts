import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The English and Polish catalogues must describe the same messages with the same
 * placeholders. A translation that drops `{field}` would render a sentence with a hole
 * where the server's parameter belongs, so placeholder sets must match key by key.
 */

const MESSAGES = join(import.meta.dir, "..", "..", "messages");

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function readCatalogue(locale: string): Record<string, unknown> {
	const parsed: unknown = JSON.parse(readFileSync(join(MESSAGES, `${locale}.json`), "utf8"));
	if (!isRecord(parsed)) throw new Error(`${locale}.json must hold a JSON object`);

	return parsed;
}

// Derived from the catalogue directory so a new locale file is guarded
// automatically instead of needing a hand-maintained list entry.
const LOCALES = readdirSync(MESSAGES)
	.filter((file) => file.endsWith(".json"))
	.map((file) => file.slice(0, -".json".length))
	.filter((locale) => locale !== "en")
	.toSorted();
const en = readCatalogue("en");
const catalogues = LOCALES.map((locale) => [locale, readCatalogue(locale)] as const);

const placeholders = (value: unknown): string[] =>
	[...new Set([...JSON.stringify(value).matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? ""))].toSorted();

/** Plural categories a variant message declares, or null when the value is not a `cat`-selected variant. */
function pluralVariants(value: unknown): string[] | null {
	if (!Array.isArray(value)) return null;
	const variant: unknown = value[0];
	if (!(isRecord(variant) && isRecord(variant.match))) return null;
	if (!(Array.isArray(variant.selectors) && variant.selectors.includes("cat"))) return null;

	return Object.keys(variant.match)
		.filter((key) => key.startsWith("cat="))
		.map((key) => key.slice("cat=".length));
}

const ALL_CATALOGUES = [["en", en], ...catalogues] as const;

describe.each(ALL_CATALOGUES)("plural categories %s", (locale, catalogue) => {
	// No exceptions: every locale declares its full Intl category set. A missing
	// category silently falls back to `other`, so new variant keys must declare
	// every category `Intl.PluralRules(locale)` can resolve to.
	test("every Intl plural category of the locale has a variant", () => {
		const required = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
		const missing = Object.entries(catalogue).flatMap(([key, value]) => {
			const provided = pluralVariants(value);
			if (!provided) return [];

			return required.filter((category) => !provided.includes(category)).map((category) => `${key}:${category}`);
		});

		expect(missing).toEqual([]);
	});
});

describe.each(catalogues)("translation catalogue %s", (_locale, catalogue) => {
	test("defines exactly the same keys as English", () => {
		expect(Object.keys(en).filter((key) => !(key in catalogue))).toEqual([]);
		expect(Object.keys(catalogue).filter((key) => !(key in en))).toEqual([]);
	});

	test("every key has the same placeholders as English", () => {
		const mismatches = Object.keys(en).filter(
			(key) => JSON.stringify(placeholders(en[key])) !== JSON.stringify(placeholders(catalogue[key])),
		);

		expect(mismatches).toEqual([]);
	});

	test("no message is empty", () => {
		const offenders = Object.entries(catalogue).filter(([, value]) => typeof value === "string" && value.trim() === "");

		expect(offenders).toEqual([]);
	});
});
