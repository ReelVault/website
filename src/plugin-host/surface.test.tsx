import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** A refused ESM entry path falls back to "unavailable" instead of crashing the render. */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let entry: string | undefined = "./dist/ui/index.js";
const moduleUrls: string[] = [];

const PACKAGE_PREFIX = /^\.\//;

function PluginCustomElementStub({ moduleUrl }: { moduleUrl: string }) {
	moduleUrls.push(moduleUrl);

	return <div data-testid="plugin-element" />;
}

function PluginSchemaSurfaceStub() {
	return <div data-testid="plugin-schema" />;
}

await mock.module("@/client/hooks/use-plugin-ui", () => ({
	usePluginUiManifest: () => ({
		data: {
			plugins: {
				"plugin-1": { version: "1.2.3", ...(entry ? { entry } : {}) },
			},
		},
	}),
	// Mirrors the real helper's contract: a refused path comes back undefined.
	getPluginUiFileUrl: (pluginId: string, path: string) =>
		path.includes("..") ? undefined : `https://api.test/v1/plugins/ui/${pluginId}/${path.replace(PACKAGE_PREFIX, "")}`,
}));

await mock.module("@/plugin-host/custom-element", () => ({
	PluginCustomElement: PluginCustomElementStub,
}));

await mock.module("@/plugin-host/ui-context", () => ({
	usePluginUiContext: () => ({}),
}));

await mock.module("@/plugin-host/schema/renderer", () => ({
	PluginSchemaSurface: PluginSchemaSurfaceStub,
}));

const { cleanup, render } = await import("@testing-library/react");
const { PluginSurface } = await import("@/plugin-host/surface");

afterEach(() => {
	cleanup();
	entry = "./dist/ui/index.js";
	moduleUrls.length = 0;
});
afterAll(() => mock.restore());
registerDomSuite();

describe("plugin surface entry URL", () => {
	test("loads a valid entry with the version query", () => {
		const view = render(<PluginSurface pluginId="plugin-1" tag="plugin-el" />);

		expect(moduleUrls).toEqual(["https://api.test/v1/plugins/ui/plugin-1/dist/ui/index.js?v=1.2.3"]);
		expect(view.queryByTestId("plugin-element")).toBeTruthy();
	});

	test("a refused entry path renders the unavailable fallback without importing anything", () => {
		entry = "../../evil.js";

		const view = render(<PluginSurface pluginId="plugin-1" tag="plugin-el" />);

		expect(moduleUrls).toEqual([]);
		expect(view.queryByTestId("plugin-element")).toBeNull();
		expect(view.container.querySelector("p")?.textContent).toBeTruthy();
	});
});
