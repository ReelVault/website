import { afterEach, beforeAll, describe, expect, mock, spyOn, test } from "bun:test";

import type { PluginUiSchemaSurface } from "@reelvault/sdk/plugin";
import { cleanup, fireEvent, render } from "@testing-library/react";

import type { ResolvedPluginSlot } from "@/client/hooks/use-plugin-ui";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Dashboard sections are host-rendered schema surfaces, not only custom elements. */

beforeAll(() => ensureDom());
registerDomSuite(() => mock.restore());

const router = await import("@tanstack/react-router");
const navigateMock = mock((_options: Record<string, unknown>) => undefined);
await mock.module("@tanstack/react-router", () => ({
	...router,
	// Honor the select contract: a selector call returns the selected value, not the location.
	useLocation: (options?: { select?: (location: { pathname: string }) => unknown }) =>
		options?.select ? options.select({ pathname: "/dashboard" }) : { pathname: "/dashboard" },
	useNavigate: () => navigateMock,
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

/** Inert fixture value: a `javascript:` href that must be refused, never executed (assembled so href-linting does not flag test data). */
const SCRIPT_URL = ["javascript", "alert(1)"].join(":");

function renderAction(action: ResolvedPluginSlot["action"]) {
	setContributions([{ pluginId: "fixture", label: "Open", action }]);

	return render(<PluginSlotHost name="player-footer" />);
}

afterEach(() => {
	cleanup();
	contributions = [];
	navigateMock.mockClear();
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

describe("plugin slot action hrefs", () => {
	test("navigate action follows root-relative app paths", () => {
		const view = renderAction({ type: "navigate", href: "/fixture" });

		fireEvent.click(view.getByRole("button", { name: "Open" }));

		expect(navigateMock).toHaveBeenCalledWith({ href: "/fixture" });
	});

	test("navigate action hands the router the trimmed path, not the raw href", () => {
		const view = renderAction({ type: "navigate", href: "  /fixture  " });

		fireEvent.click(view.getByRole("button", { name: "Open" }));

		expect(navigateMock).toHaveBeenCalledWith({ href: "/fixture" });
	});

	test("navigate action refuses external and scheme hrefs from the manifest", () => {
		for (const href of ["https://evil.example/phish", "//evil.example", SCRIPT_URL, "/\\evil.example"]) {
			const view = renderAction({ type: "navigate", href });
			fireEvent.click(view.getByRole("button", { name: "Open" }));
			cleanup();
		}

		expect(navigateMock).not.toHaveBeenCalled();
	});

	test("external action opens only http(s) URLs", () => {
		const open = spyOn(window, "open").mockImplementation(() => null);

		const view = renderAction({ type: "external", href: "https://example.com/page" });
		fireEvent.click(view.getByRole("button", { name: "Open" }));
		expect(open).toHaveBeenCalledWith("https://example.com/page", "_blank", "noopener");
		cleanup();

		open.mockClear();
		const blocked = renderAction({ type: "external", href: SCRIPT_URL });
		fireEvent.click(blocked.getByRole("button", { name: "Open" }));

		expect(open).not.toHaveBeenCalled();
	});
});
