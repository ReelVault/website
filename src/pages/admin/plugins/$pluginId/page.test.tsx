import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The plugin admin surface page: a failed refetch of the installed-plugins
 * list keeps the surface mounted on the cached plugin; the error needs no data.
 */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter({ useParams: () => ({ pluginId: "plugin-1" }) });

const PLUGIN = { id: "plugin-1", name: "Sample Plugin", state: "enabled" };

let queryData: unknown[] | undefined;
let queryError = false;
let refetchCalls = 0;

await mock.module("@/client/hooks/use-admin-plugins", () => ({
	useAdminPlugins: () => ({
		plugins: queryData ?? [],
		pluginsQuery: {
			isLoading: false,
			data: queryData,
			isError: queryError,
			error: queryError ? new Error("offline") : null,
			refetch: () => {
				refetchCalls++;

				return Promise.resolve();
			},
		},
	}),
}));

await mock.module("@/client/hooks/use-plugin-ui", () => ({
	resolvePluginText: (value: unknown) => value,
	usePluginUiManifest: () => ({
		data: {
			plugins: {
				"plugin-1": {
					defaultLocale: "en",
					pages: [{ id: "main", tag: "x-sample-admin", nav: "admin", name: "Main", schema: {} }],
				},
			},
		},
	}),
}));

function StubPluginSurface() {
	return <div data-testid="plugin-surface" />;
}

await mock.module("@/plugin-host/surface", () => ({
	PluginSurface: StubPluginSurface,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { default: PluginAdminPage } = await import("@/pages/admin/plugins/$pluginId/page");

afterEach(() => {
	queryData = undefined;
	queryError = false;
	refetchCalls = 0;
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("plugin admin surface page", () => {
	test("a failed refetch with a cached plugin list keeps the surface mounted", () => {
		queryData = [PLUGIN];
		queryError = true;
		const view = render(<PluginAdminPage />);

		expect(view.getByTestId("plugin-surface")).toBeTruthy();
		expect(view.getByText("Sample Plugin")).toBeTruthy();
	});

	test("a cold failure still shows the error state with a retry", () => {
		queryError = true;
		const view = render(<PluginAdminPage />);

		expect(view.queryByTestId("plugin-surface")).toBeNull();
		expect(view.getByText("Could not load data")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetchCalls).toBe(1);
	});
});
