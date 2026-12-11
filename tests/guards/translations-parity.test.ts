import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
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

const LOCALES = ["pl", "es", "de", "fr", "pt", "it"];
const en = readCatalogue("en");
const catalogues = LOCALES.map((locale) => [locale, readCatalogue(locale)] as const);

const placeholders = (value: unknown): string[] =>
	[...new Set([...JSON.stringify(value).matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? ""))].toSorted();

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
