import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let variant: "manifest-error" | "missing" | "page" = "manifest-error";
let retries = 0;

await mock.module("@/client/hooks/use-plugins", () => ({
	usePlugins: () => ({
		isPluginActive: () => true,
		isLoading: false,
		isError: false,
		data: [{ id: "plugin-1", state: "enabled" }],
		error: null,
		refetch: () => {
			retries += 1;
			return Promise.resolve();
		},
	}),
}));

await mock.module("@/client/hooks/use-plugin-ui", () => ({
	resolvePluginText: (text: string) => text,
	usePluginUiManifest: () => ({
		data:
			variant === "manifest-error"
				? undefined
				: {
						plugins: {
							"plugin-1": {
								pages: variant === "page" ? [{ id: "home", path: "home", name: "Home page", schema: { body: [] } }] : [],
							},
						},
					},
		isLoading: false,
		isError: variant === "manifest-error",
		error: variant === "manifest-error" ? new Error("manifest read failed") : null,
		refetch: () => {
			retries += 1;
			return Promise.resolve();
		},
	}),
}));

await mock.module("@/hooks/use-page-title", () => ({ usePageTitle: () => undefined }));
function PluginSurfaceStub() {
	return <div data-testid="plugin-surface" />;
}

await mock.module("@/plugin-host/surface", () => ({ PluginSurface: PluginSurfaceStub }));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { PluginPageHost } = await import("@/plugin-host/page-host");

afterEach(() => {
	cleanup();
	variant = "manifest-error";
	retries = 0;
});
afterAll(() => mock.restore());
registerDomSuite();

describe("plugin page host", () => {
	test("a failed manifest read shows a retryable error instead of claiming the page does not exist", () => {
		const view = render(<PluginPageHost pluginId="plugin-1" pagePath="home" />);

		expect(view.queryByText("Plugin unavailable or page does not exist.")).toBeNull();
		expect(view.getByRole("button", { name: "Try again" })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(retries).toBeGreaterThan(0);
	});

	test("a successful read without the page still reports it as unavailable", () => {
		variant = "missing";
		const view = render(<PluginPageHost pluginId="plugin-1" pagePath="home" />);

		expect(view.getByText("Plugin unavailable or page does not exist.")).toBeTruthy();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});

	test("a plugin page exposes its title as the h1 and a main landmark", () => {
		variant = "page";
		const view = render(<PluginPageHost pluginId="plugin-1" pagePath="home" />);

		expect(view.getByRole("heading", { level: 1, name: "Home page" })).toBeTruthy();
		expect(view.container.querySelector("main#main-content")).not.toBeNull();
	});
});
