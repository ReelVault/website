import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { PluginUiSchemaSurface } from "@reelvault/sdk/plugin";
import { cleanup, render } from "@testing-library/react";
import type { ResolvedPluginSlot } from "@/client/hooks/use-plugin-ui";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Dashboard sections are host-rendered schema surfaces, not only custom elements. */

beforeAll(() => ensureDom());
registerDomSuite(() => mock.restore());

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({
	...router,
	// Honor the select contract: a selector call returns the selected value, not the location.
	useLocation: (options?: { select?: (location: { pathname: string }) => unknown }) =>
		options?.select ? options.select({ pathname: "/dashboard" }) : { pathname: "/dashboard" },
	useNavigate: () => mock(),
}));

const dialogContext = await import("@/plugin-host/plugin-dialog-context");
await mock.module("@/plugin-host/plugin-dialog-context", () => ({
	...dialogContext,
	usePluginDialogController: () => ({ openDialog: mock() }),
}));

const uiHooks = await import("@/client/hooks/use-plugin-ui");
let contributions: ResolvedPluginSlot[] = [];
await mock.module("@/client/hooks/use-plugin-ui", () => ({
	...uiHooks,
	usePluginSlots: () => ({ contributions, isLoading: false, isError: false }),
	usePluginUiManifest: () => ({ data: { plugins: {} }, isLoading: false, isError: false }),
}));

interface SurfaceProps {
	pluginId: string;
	tag?: string | undefined;
	schema?: PluginUiSchemaSurface | undefined;
}

/** The surface receives the schema unchanged and renders its first text node. */
function TestSurface({ pluginId, tag, schema }: SurfaceProps) {
	const node = schema?.body[0];
	const text = node && "text" in node ? node.text : undefined;

	return <div data-plugin={pluginId}>{typeof text === "string" ? text : (tag ?? "")}</div>;
}

await mock.module("@/plugin-host/surface", () => ({ PluginSurface: TestSurface }));

const { PluginSlotHost } = await import("@/plugin-host/slot-host");

const SCHEMA: PluginUiSchemaSurface = { body: [{ type: "text", text: "Dashboard card" }] };

function setContributions(entries: ResolvedPluginSlot[]): void {
	contributions = entries;
}

afterEach(() => {
	cleanup();
	contributions = [];
});

describe("plugin dashboard section slots", () => {
	test("renders a schema contribution through the host surface", () => {
		setContributions([{ pluginId: "fixture", label: "Status", schema: SCHEMA }]);

		const view = render(<PluginSlotHost name="dashboard-section" />);
		expect(view.container.textContent).toBe("Dashboard card");
		expect(view.container.querySelector("button")).toBeNull();
	});

	test("keeps custom element contributions rendering their tag", () => {
		setContributions([{ pluginId: "fixture", label: "Widget", element: { tag: "rv-fixture-widget" } }]);

		const view = render(<PluginSlotHost name="dashboard-section" />);
		expect(view.container.textContent).toBe("rv-fixture-widget");
	});

	test("skips an action-only contribution in the sections variant", () => {
		setContributions([{ pluginId: "fixture", label: "Open", action: { type: "navigate", href: "/fixture" } }]);

		const view = render(<PluginSlotHost name="dashboard-section" />);
		expect(view.container.textContent).toBe("");
	});
});
