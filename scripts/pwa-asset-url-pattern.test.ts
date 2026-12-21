import { describe, expect, test } from "bun:test";

import { isSameOriginAppAsset } from "./pwa-asset-url-pattern";

const ORIGIN = "https://tv.example";

function matches(href: string, origin = ORIGIN): boolean {
	return isSameOriginAppAsset({ url: new URL(href) }, origin);
}

describe("PWA asset runtime-cache predicate", () => {
	test("matches this app's own /assets/ files", () => {
		expect(matches(`${ORIGIN}/assets/index-abc123.js`)).toBe(true);
		expect(matches(`${ORIGIN}/assets/`)).toBe(true);
	});

	test("rejects /assets/ paths nested under another route, such as plugin UI bundles", () => {
		expect(matches(`${ORIGIN}/v1/plugins/ui/org.example/assets/index.js`)).toBe(false);
		expect(matches(`${ORIGIN}/v1/plugins/ui/org.example/assets/`)).toBe(false);
	});

	test("rejects /assets/ URLs on another origin", () => {
		expect(matches("https://cdn.example/assets/index.js")).toBe(false);
		expect(matches("https://tv.example.evil.test/assets/index.js")).toBe(false);
	});
});
