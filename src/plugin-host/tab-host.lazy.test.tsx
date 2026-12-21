import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { cleanup, render } from "@testing-library/react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The lazy facade must not fetch the tab renderer chunk for a host nobody contributes a tab to. */

beforeAll(() => ensureDom());
registerDomSuite(() => mock.restore());

const uiHooks = await import("@/client/hooks/use-plugin-ui");
let tabCount = 0;
await mock.module("@/client/hooks/use-plugin-ui", () => ({
	...uiHooks,
	usePluginTabs: () => ({ tabs: Array.from({ length: tabCount }), isLoading: false, isError: false }),
}));

function RendererStub() {
	return <div data-testid="renderer">renderer</div>;
}

let rendererLoads = 0;
await mock.module("@/plugin-host/tab-host", () => {
	rendererLoads += 1;

	return { PluginTabHost: RendererStub };
});

const { PluginTabHost } = await import("@/plugin-host/tab-host.lazy");

afterEach(() => {
	cleanup();
	tabCount = 0;
	rendererLoads = 0;
});

describe("lazy plugin tab host", () => {
	test("renders nothing and never loads the renderer when no plugin contributes a tab", async () => {
		const view = render(<PluginTabHost host="details" />);
		await Bun.sleep(20);

		expect(view.container.innerHTML).toBe("");
		expect(rendererLoads).toBe(0);
	});

	test("loads the renderer once a tab exists", async () => {
		tabCount = 1;

		const view = render(<PluginTabHost host="details" />);

		expect((await view.findByTestId("renderer")).textContent).toBe("renderer");
		expect(rendererLoads).toBe(1);
	});
});
