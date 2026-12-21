import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { cleanup, render } from "@testing-library/react";

import type { ResolvedPluginSlot } from "@/client/hooks/use-plugin-ui";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The lazy facade must not fetch the slot renderer chunk for a slot nobody contributes to. */

beforeAll(() => ensureDom());
registerDomSuite(() => mock.restore());

const uiHooks = await import("@/client/hooks/use-plugin-ui");
let contributions: ResolvedPluginSlot[] = [];
await mock.module("@/client/hooks/use-plugin-ui", () => ({
	...uiHooks,
	usePluginSlots: () => ({ contributions, isLoading: false, isError: false }),
}));

function RendererStub() {
	return <div data-testid="renderer">renderer</div>;
}

let rendererLoads = 0;
await mock.module("@/plugin-host/slot-host", () => {
	rendererLoads += 1;

	return { PluginSlotHost: RendererStub };
});

const { PluginSlotHost } = await import("@/plugin-host/slot-host.lazy");

afterEach(() => {
	cleanup();
	contributions = [];
	rendererLoads = 0;
});

describe("lazy plugin slot host", () => {
	test("renders nothing and never loads the renderer when the slot has no contribution", async () => {
		const view = render(<PluginSlotHost name="dashboard-section" />);
		await Bun.sleep(20);

		expect(view.container.innerHTML).toBe("");
		expect(rendererLoads).toBe(0);
	});

	test("loads the renderer once a contribution exists", async () => {
		contributions = [{ pluginId: "fixture", label: "Status" }];

		const view = render(<PluginSlotHost name="dashboard-section" />);

		expect((await view.findByTestId("renderer")).textContent).toBe("renderer");
		expect(rendererLoads).toBe(1);
	});
});
