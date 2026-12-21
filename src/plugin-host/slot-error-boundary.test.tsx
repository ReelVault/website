import { afterEach, describe, expect, spyOn, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { PluginSlotBoundary } from "./slot-error-boundary";

/**
 * A failed slot contribution stays hidden while its identity is unchanged,
 * but a new `resetKey` (new params, new entry, new plugin version) gives the
 * boundary a fresh chance instead of blanking every later surface.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

// The boundary logs caught errors; keep the passing run quiet.
const consoleError = spyOn(console, "error").mockImplementation(() => undefined);

function Bomb({ explode }: { explode: boolean }) {
	if (explode) throw new Error("fixture contribution failed");

	return <span>recovered</span>;
}

afterEach(cleanup);
registerDomSuite(() => {
	consoleError.mockRestore();
});

describe("PluginSlotBoundary resetKey", () => {
	test("a throw hides the children until the resetKey changes, then recovers", () => {
		const view = render(
			<PluginSlotBoundary pluginId="fixture" resetKey="params-a">
				<Bomb explode />
			</PluginSlotBoundary>,
		);
		expect(view.getByRole("status").textContent).toBe("This plugin element could not be displayed.");

		// Same identity: the failure is sticky even though the child would now render.
		view.rerender(
			<PluginSlotBoundary pluginId="fixture" resetKey="params-a">
				<Bomb explode={false} />
			</PluginSlotBoundary>,
		);
		expect(view.getByRole("status").textContent).toBe("This plugin element could not be displayed.");

		// New identity (new params/entry): the boundary recovers.
		view.rerender(
			<PluginSlotBoundary pluginId="fixture" resetKey="params-b">
				<Bomb explode={false} />
			</PluginSlotBoundary>,
		);
		expect(view.container.textContent).toBe("recovered");
	});
});
