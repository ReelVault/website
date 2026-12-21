import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { PluginUiSchemaSurface } from "@reelvault/sdk/plugin";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Nested schema sections advance heading levels instead of flattening everything to h2. */

ensureDom();
overwriteGetLocale(() => "en");

await mock.module("./use-schema-runtime", () => ({
	useSchemaRuntime: () => ({
		scope: {
			form: {},
			data: {},
			context: {
				protocolVersion: 1,
				pluginId: "fixture",
				params: {},
				locale: "en",
				theme: "light",
				apiBaseUrl: "",
			},
		},
		dataLoading: false,
		dataErrors: {},
		fieldErrors: {},
		actionPending: false,
		setField: () => undefined,
		runAction: () => undefined,
	}),
}));

const { cleanup, render } = await import("@testing-library/react");
const { PluginSchemaSurface } = await import("@/plugin-host/schema/renderer");

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const SCHEMA: PluginUiSchemaSurface = {
	body: [
		{
			type: "section",
			title: "Outer section",
			children: [
				{ type: "heading", level: 2, text: "Inside outer" },
				{
					type: "section",
					title: "Inner section",
					children: [
						{ type: "heading", level: 2, text: "Inside inner" },
						{ type: "heading", level: 3, text: "Sub heading" },
					],
				},
			],
		},
	],
};

describe("schema heading hierarchy", () => {
	test("top-level sections are h2 and nested content steps down", () => {
		const view = render(
			<PluginSchemaSurface
				pluginId="fixture"
				schema={SCHEMA}
				context={{ protocolVersion: 1, pluginId: "fixture", params: {}, locale: "en", theme: "light", apiBaseUrl: "" }}
			/>,
		);

		expect(view.getByRole("heading", { level: 2, name: "Outer section" })).toBeTruthy();
		expect(view.getByRole("heading", { level: 3, name: "Inside outer" })).toBeTruthy();
		expect(view.getByRole("heading", { level: 3, name: "Inner section" })).toBeTruthy();
		expect(view.getByRole("heading", { level: 4, name: "Inside inner" })).toBeTruthy();
		expect(view.getByRole("heading", { level: 4, name: "Sub heading" })).toBeTruthy();
	});
});
