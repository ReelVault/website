import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The installed plugin list follows the search text and the category filter. The category comes from
 * the catalog entry of each installed plugin, so a plugin without a catalog entry is left out by a
 * category choice.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the page.
ensureDom();

const { cleanup, fireEvent, render } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

const installed = [
	{
		id: "org.reelvault.subtitle-helper",
		name: "Subtitle Helper",
		description: "Finds subtitle files",
		actions: { manage: { allowed: true } },
	},
	{
		id: "org.reelvault.metadata-pro",
		name: "Metadata Pro",
		description: "Matches titles to catalog entries",
		actions: { manage: { allowed: true } },
	},
];

const catalog = [
	{
		id: "org.reelvault.subtitle-helper",
		name: "Subtitle Helper",
		description: "Finds subtitle files",
		category: "subtitles",
		status: "installed",
	},
	{
		id: "org.reelvault.metadata-pro",
		name: "Metadata Pro",
		description: "Matches titles to catalog entries",
		category: "metadata",
		status: "installed",
	},
	{
		id: "org.reelvault.extra-plugin",
		name: "Extra Plugin",
		description: "Available in the catalog",
		category: "other",
		status: "available",
	},
];

const searchState: { view?: string; category?: string } = { view: "installed" };

function TestLink({ children }: { children?: ReactNode }) {
	return <span>{children}</span>;
}

const router = await import("@tanstack/react-router");
const adminUi = await import("@/pages/admin/admin-ui");

await mock.module("@tanstack/react-router", () => ({
	...router,
	Link: TestLink,
	useSearch: () => ({ ...searchState }),
	useNavigate: () => () => Promise.resolve(),
}));

// The search box is replaced by two buttons: typed text reaches React through a change event that
// this DOM environment does not deliver, so the page gets the same text from a click instead.
function AdminSearch({ onChange }: { onChange: (value: string) => void }) {
	return (
		<>
			<button type="button" onClick={() => onChange("subtitle")}>
				search subtitle
			</button>
			<button type="button" onClick={() => onChange("")}>
				clear search
			</button>
		</>
	);
}

await mock.module("@/pages/admin/admin-ui", () => ({
	...adminUi,
	AdminSearch,
}));

const noop = () => Promise.resolve();

// The page derives catalog install actions from the viewer's plugin.manage permission.
await mock.module("@/pages/admin/plugins/plugin-catalog-actions", () => ({
	usePluginCatalogActions: () => ({
		canManage: true,
		install: () => ({ allowed: true }),
		uninstall: () => ({ allowed: true }),
	}),
}));

let pluginsState: "success" | "cached-error" | "cold-error" = "success";
let catalogState: "success" | "cached-error" | "cold-error" = "success";

await mock.module("@/client/hooks/use-admin-plugins", () => ({
	useAdminPlugins: () => ({
		plugins: pluginsState === "cold-error" ? [] : installed,
		pluginsQuery: {
			isLoading: false,
			isError: pluginsState !== "success",
			data: pluginsState === "cold-error" ? undefined : installed,
			error: pluginsState === "success" ? null : new Error("plugins read failed"),
			refetch: noop,
		},
		reloadAll: noop,
		enablePlugin: noop,
		disablePlugin: noop,
		reloadPlugin: noop,
		setPluginCsp: noop,
		setPluginsEnabled: noop,
		setPluginPinned: noop,
		isBulkUpdating: false,
		isReloadingAll: false,
		isEnabling: false,
		isDisabling: false,
		isReloading: false,
	}),
}));

await mock.module("@/client/hooks/use-plugin-catalog", () => ({
	usePluginCatalog: () => ({
		catalog: catalogState === "cold-error" ? [] : catalog,
		catalogQuery: {
			isLoading: false,
			isError: catalogState !== "success",
			data: catalogState === "cold-error" ? undefined : { plugins: catalog },
			error: catalogState === "success" ? null : new Error("catalog read failed"),
			refetch: noop,
		},
		unavailableRepositories: [],
		repositories: [],
		installPlugin: noop,
		installArchive: noop,
		archiveEntries: [],
		archiveSummary: null,
		isInstallingArchive: false,
		clearArchiveEntries: () => undefined,
		uninstallPlugin: noop,
		createRepository: noop,
		updateRepository: noop,
		deleteRepository: noop,
		refreshRepository: noop,
		isInstalling: false,
		isUninstalling: false,
		isCreatingRepository: false,
		isUpdatingRepository: false,
		isDeletingRepository: false,
		isRefreshingRepository: false,
	}),
}));

// The cards have their own behaviour; the page's filtering is what this file checks.
// The toggle is an empty button so the card's text stays exactly the plugin name.
function PluginCard({ plugin, onToggleSelect }: { plugin: { name: string }; onToggleSelect?: () => void }) {
	return (
		<div data-testid="installed-card">
			{plugin.name}
			<button type="button" aria-label={`select ${plugin.name}`} onClick={() => onToggleSelect?.()} />
		</div>
	);
}

function PluginCatalogCard({ entry }: { entry: { name: string } }) {
	return <div data-testid="catalog-card">{entry.name}</div>;
}

await mock.module("@/pages/admin/plugins/components/plugin-card", () => ({
	PluginCard,
}));

await mock.module("@/pages/admin/plugins/components/plugin-catalog-card", () => ({
	PluginCatalogCard,
}));

// The category label helper moved to its own module so the card file exports components only.
await mock.module("@/pages/admin/plugins/components/plugin-catalog-card.utils", () => ({
	pluginCatalogCategoryLabel: (category: string) => category,
}));

const { default: AdminPluginsPage } = await import("@/pages/admin/plugins/plugins-page");

function renderPage(search: { view?: string; category?: string }) {
	searchState.view = search.view;
	searchState.category = search.category;

	return render(<AdminPluginsPage />);
}

const METADATA_CATEGORY_NAME = /metadata/;
const AVAILABLE_VIEW_NAME = /Available/;

function installedNames(view: ReturnType<typeof renderPage>): string[] {
	return [...view.container.querySelectorAll('[data-testid="installed-card"]')].map((card) => card.textContent);
}

afterEach(() => {
	searchState.view = "installed";
	searchState.category = undefined;
	pluginsState = "success";
	catalogState = "success";
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("installed plugin list filters", () => {
	test("with no view in the address the installed plugins are listed by default", () => {
		const view = renderPage({});

		expect(installedNames(view)).toEqual(["Subtitle Helper", "Metadata Pro"]);
		expect(view.getByText("Installed plugins")).toBeTruthy();
		expect(view.queryByText("Plugin catalog")).toBeNull();
	});

	test("with no filter every installed plugin is listed", () => {
		const view = renderPage({ view: "installed" });

		expect(installedNames(view)).toEqual(["Subtitle Helper", "Metadata Pro"]);
		expect(view.getByRole("group", { name: "Plugins view" })).toBeTruthy();
		expect(view.getByRole("group", { name: "Filter by category" })).toBeTruthy();
	});

	test("the search text narrows the installed list", () => {
		const view = renderPage({ view: "installed" });

		fireEvent.click(view.getByRole("button", { name: "search subtitle" }));

		expect(installedNames(view)).toEqual(["Subtitle Helper"]);
	});

	test("clearing the search text lists the installed plugins again", () => {
		const view = renderPage({ view: "installed" });

		fireEvent.click(view.getByRole("button", { name: "search subtitle" }));
		fireEvent.click(view.getByRole("button", { name: "clear search" }));

		expect(installedNames(view)).toEqual(["Subtitle Helper", "Metadata Pro"]);
	});

	test("the category filter narrows the installed list by the catalog category", () => {
		const view = renderPage({ view: "installed", category: "metadata" });

		expect(installedNames(view)).toEqual(["Metadata Pro"]);
	});

	test("the search text and the category filter narrow the list together and offer a clear-filters action", () => {
		const view = renderPage({ view: "installed", category: "metadata" });

		fireEvent.click(view.getByRole("button", { name: "search subtitle" }));

		expect(installedNames(view)).toEqual([]);
		expect(view.getByText("No plugins match the current filters")).toBeTruthy();
		expect(view.queryByText("No plugins installed")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Clear filters" }));
		expect(installedNames(view)).toEqual(["Metadata Pro"]);
	});

	test("changing the search clears the bulk selection for good", () => {
		const view = renderPage({ view: "installed" });

		fireEvent.click(view.getByRole("button", { name: "select Subtitle Helper" }));
		expect(view.getByRole("button", { name: "Enable selected" })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "search subtitle" }));
		expect(view.queryByRole("button", { name: "Enable selected" })).toBeNull();
		expect(installedNames(view)).toEqual(["Subtitle Helper"]);

		// Clearing the search lists everything again, but the pick stays cleared:
		// a bulk action must never touch plugins a filter hid.
		fireEvent.click(view.getByRole("button", { name: "clear search" }));
		expect(installedNames(view)).toEqual(["Subtitle Helper", "Metadata Pro"]);
		expect(view.queryByRole("button", { name: "Enable selected" })).toBeNull();
	});

	test("changing the category or the view clears the bulk selection", () => {
		const view = renderPage({ view: "installed" });

		fireEvent.click(view.getByRole("button", { name: "select Subtitle Helper" }));
		expect(view.getByRole("button", { name: "Enable selected" })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: METADATA_CATEGORY_NAME }));
		expect(view.queryByRole("button", { name: "Enable selected" })).toBeNull();

		// The pick can be made again, and switching the view clears it the same way.
		fireEvent.click(view.getByRole("button", { name: "select Subtitle Helper" }));
		expect(view.getByRole("button", { name: "Enable selected" })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: AVAILABLE_VIEW_NAME }));
		expect(view.queryByRole("button", { name: "Enable selected" })).toBeNull();
	});

	test("a failed refetch keeps the cached installed cards", () => {
		pluginsState = "cached-error";

		const view = renderPage({ view: "installed" });

		expect(installedNames(view)).toEqual(["Subtitle Helper", "Metadata Pro"]);
		expect(view.queryByText("Could not fetch the plugin list")).toBeNull();
	});

	test("a cold plugins failure still shows the error state", () => {
		pluginsState = "cold-error";

		const view = renderPage({ view: "installed" });

		expect(view.getByText("Could not fetch the plugin list")).toBeTruthy();
		expect(installedNames(view)).toEqual([]);
	});

	test("a failed catalog refetch keeps the cached catalog cards", () => {
		catalogState = "cached-error";

		const view = renderPage({ view: "available" });

		expect(view.queryByText("Could not fetch the plugin catalog")).toBeNull();
		expect(view.container.querySelectorAll('[data-testid="catalog-card"]').length).toBeGreaterThan(0);
	});

	test("the category choices are offered in the installed view too", () => {
		const view = renderPage({ view: "installed" });

		expect(view.getByText("metadata")).toBeTruthy();
		expect(view.getByText("subtitles")).toBeTruthy();
	});
});
