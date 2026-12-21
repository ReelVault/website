import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PLUGIN_DECORATION_ANCHORS } from "@reelvault/sdk/plugin";

/**
 * Seasonal plugins target anchors by name. Markup that loses one still builds and renders, and the
 * event silently stops decorating that place.
 */

const SOURCES = join(import.meta.dir, "..", "..", "src");

const markup = readdirSync(SOURCES, { recursive: true, encoding: "utf8" })
	.filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"))
	.map((file) => readFileSync(join(SOURCES, file), "utf8"))
	.join("\n");

describe("decoration anchors", () => {
	test("every anchor the plugin API names is marked somewhere in the UI", () => {
		expect(PLUGIN_DECORATION_ANCHORS.filter((anchor) => !markup.includes(`<DecorAnchor name="${anchor}" />`))).toEqual([]);
	});
});
