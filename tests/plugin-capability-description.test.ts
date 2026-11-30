import { describe, expect, test } from "bun:test";
import { capabilityDescription } from "@/pages/admin/plugins/components/plugin-capability-description";
import { locales, overwriteGetLocale } from "@/paraglide/runtime";
import contract from "../../sdk/generated/plugin-contract.json";

const capabilities: readonly string[] = contract.capabilities;

describe("plugin capability descriptions", () => {
	test("the SDK contract lists unique capabilities", () => {
		expect(capabilities.length).toBeGreaterThan(0);
		expect(new Set(capabilities).size).toBe(capabilities.length);
	});

	for (const locale of locales) {
		test(`every SDK capability has a description in ${locale}`, () => {
			overwriteGetLocale(() => locale);

			for (const capability of capabilities) {
				const description = capabilityDescription(capability).trim();

				expect(description.length).toBeGreaterThan(0);
				// The raw name is the fallback for unknown values, not a description.
				expect(description).not.toBe(capability);
			}
		});
	}
});
