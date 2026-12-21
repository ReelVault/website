import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

// React reads browser event support when it loads, so the DOM is installed before Testing Library and the page.
ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render, screen } = await import("@testing-library/react");

const PLUGIN_ID = "org.example.seasonal";
const currentSearch: { tab?: string } = {};

const configDetails = {
	id: "config-1",
	pluginId: PLUGIN_ID,
	name: "Seasonal events",
	fields: [],
	config: {},
};

const plugins = [
	{
		id: PLUGIN_ID,
		name: "Seasonal events",
		version: "1.0.0",
		state: "enabled",
		providers: 0,
		subtitleProviders: 0,
		jobs: 0,
		capabilities: [],
		updateAvailable: false,
		actions: { edit: { allowed: true }, manage: { allowed: true } },
	},
];

function GrantPanelMock() {
	return <div>Grant panel content</div>;
}

function ContributionsPanelMock() {
	return <div>Contributions panel content</div>;
}

function OperationsPanelMock() {
	return <div>Operations panel content</div>;
}

function UiSwitchesMock() {
	return <div>Interface panel content</div>;
}

await mockRouter({
	useParams: () => ({ id: PLUGIN_ID }),
	useSearch: () => ({ ...currentSearch }),
	useNavigate: () => () => Promise.resolve(),
});

await mock.module("@/hooks/use-unsaved-changes-guard", () => ({
	useUnsavedChangesGuard: () => ({ leaveRequested: false, answerLeave: () => undefined }),
}));

await mock.module("@/client/hooks/use-admin-plugin-config", () => ({
	useAdminPluginConfig: () => ({
		configDetails,
		isLoading: false,
		isError: false,
		error: null,
		refetch: () => Promise.resolve(),
		updateConfig: () => Promise.resolve(),
		isUpdating: false,
		resetConfig: () => Promise.resolve(),
		importConfig: () => Promise.resolve(),
		exportConfig: () => Promise.resolve({}),
		isResetting: false,
		isImporting: false,
	}),
}));

await mock.module("@/client/hooks/use-admin-plugins", () => ({
	useAdminPlugins: () => ({
		plugins,
		reloadPlugin: () => Promise.resolve(),
		isReloading: false,
	}),
}));

await mock.module("@/plugin-host/tab-host", () => ({
	PluginTabTriggers: () => null,
	PluginTabContents: () => null,
}));

await mock.module("@/pages/admin/plugins/components/plugin-grant-panel", () => ({
	PluginGrantPanel: GrantPanelMock,
}));
await mock.module("@/pages/admin/plugins/components/plugin-contributions-panel", () => ({
	PluginContributionsPanel: ContributionsPanelMock,
}));
await mock.module("@/pages/admin/plugins/components/plugin-operations-panel", () => ({
	PluginOperationsPanel: OperationsPanelMock,
}));
await mock.module("@/pages/admin/plugins/by-id/components/plugin-ui-switches", () => ({
	PluginUiSwitches: UiSwitchesMock,
}));

const { default: AdminPluginSettingsPage } = await import("@/pages/admin/plugins/by-id/plugins-by-id-page");

afterEach(() => {
	cleanup();
	currentSearch.tab = undefined;
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("plugin settings tabs", () => {
	test("opens on the plugin configuration and keeps the server sections in their own tabs", () => {
		const view = render(<AdminPluginSettingsPage />);

		expect(view.getByRole("tab", { name: "Configuration parameters" })).toBeTruthy();
		expect(view.getByRole("tab", { name: "Permissions and consent" })).toBeTruthy();
		expect(view.getByRole("tab", { name: "Contributions" })).toBeTruthy();
		expect(view.getByRole("tab", { name: "Operations" })).toBeTruthy();
		expect(view.getByRole("tab", { name: "Interface" })).toBeTruthy();
		expect(view.getByText("No configuration options")).toBeTruthy();
		expect(view.queryByText("Grant panel content")).toBeNull();
	});

	test("an explicit tab in the address opens that section only", async () => {
		currentSearch.tab = "consent";
		const view = render(<AdminPluginSettingsPage />);

		expect(await screen.findByText("Grant panel content")).toBeTruthy();
		expect(view.queryByText("No configuration options")).toBeNull();
	});

	test("an unknown tab falls back to the configuration", () => {
		currentSearch.tab = "unknown";
		const view = render(<AdminPluginSettingsPage />);

		expect(view.getByText("No configuration options")).toBeTruthy();
	});
});
