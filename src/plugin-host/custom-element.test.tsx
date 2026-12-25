import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import type { PluginUiContext } from "@reelvault/sdk/plugin";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * A plugin update changes `moduleUrl` (`?v=<version>`) inside the same mount:
 * the previous version's load error must not shadow the new version once it
 * imports successfully. A tag already owned by a different module stays a
 * hard `reload_required` error — custom elements cannot be redefined.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render, waitFor } = await import("@testing-library/react");

// The host API wiring is not under test; stub it so the component loads
// without the router/client graph.
await mock.module("./use-plugin-element-host", () => ({ usePluginElementHost: () => null }));

const { PluginCustomElement } = await import("./custom-element");

const fixtureDir = mkdtempSync(join(tmpdir(), "rv-custom-element-"));

afterAll(() => rmSync(fixtureDir, { recursive: true, force: true }));

/** Writes a module fixture that registers `tag`, returning its importable URL. */
function moduleUrlFor(tag: string, version: string): string {
	const file = join(fixtureDir, `${tag}-${version}.mjs`);
	writeFileSync(file, `customElements.define(${JSON.stringify(tag)}, class extends HTMLElement {});\n`);

	return pathToFileURL(file).href;
}

/** URL of a module that does not exist: the import rejects like a failed fetch. */
function missingModuleUrl(tag: string): string {
	return pathToFileURL(join(fixtureDir, `${tag}-missing.mjs`)).href;
}

const CONTEXT: PluginUiContext = {
	protocolVersion: 1,
	pluginId: "fixture",
	params: {},
	locale: "en",
	theme: "light",
	apiBaseUrl: "",
};

function renderElement(tag: string, moduleUrl: string) {
	return render(<PluginCustomElement pluginId="fixture" tag={tag} moduleUrl={moduleUrl} context={CONTEXT} />);
}

afterEach(cleanup);
registerDomSuite(() => mock.restore());

describe("PluginCustomElement module version change", () => {
	test("a failing module replaced by a working one in the same mount clears the error", async () => {
		const tag = "rv-fixture-recover";
		const view = renderElement(tag, missingModuleUrl(tag));

		await waitFor(() => expect(view.getByRole("alert")).toBeTruthy());

		view.rerender(<PluginCustomElement pluginId="fixture" tag={tag} moduleUrl={moduleUrlFor(tag, "v2")} context={CONTEXT} />);

		await waitFor(() => expect(view.container.querySelector(tag)).toBeTruthy());
		expect(view.queryByRole("alert")).toBeNull();
	});

	test("a working module replaced by a version whose tag another module owns still requires a reload", async () => {
		const tag = "rv-fixture-owned";
		const view = renderElement(tag, moduleUrlFor(tag, "v1"));
		await waitFor(() => expect(view.container.querySelector(tag)).toBeTruthy());

		view.rerender(<PluginCustomElement pluginId="fixture" tag={tag} moduleUrl={moduleUrlFor(tag, "v2")} context={CONTEXT} />);

		// The v1 module already registered the tag; v2 can never redefine it in
		// this document, so the previous version stays on screen behind the
		// reload-required error instead of silently swapping implementations.
		await waitFor(() => expect(view.getByRole("alert").textContent).toContain("Reload the page"));
	});
});
