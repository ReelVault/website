import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { ReactNode } from "react";
import type { PluginCatalogDetail } from "@/pages/admin/plugins/components/plugin-catalog-detail";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Admin controls follow the action decisions on the server DTO. A viewer's role
 * never decides what a button does: `allowed` disables it and `reason` explains
 * why. These tests render the real controls with allowed and refused decisions.
 * Mocks are installed in `beforeAll` so other UI test files' module stubs cannot
 * leak into the components under test.
 */

ensureDom();

const { cleanup, render } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

const noopVoid = () => undefined;

function TestLink({ children, className }: { children: ReactNode; className?: string }) {
	return <span className={className}>{children}</span>;
}

let PluginCatalogDetailComponent: typeof PluginCatalogDetail;

beforeAll(async () => {
	const router = await import("@tanstack/react-router");
	await mock.module("@tanstack/react-router", () => ({
		...router,
		Link: TestLink,
		useNavigate: () => () => Promise.resolve(),
		useSearch: () => ({}),
	}));

	({ PluginCatalogDetail: PluginCatalogDetailComponent } = await import("@/pages/admin/plugins/components/plugin-catalog-detail"));
});

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

function catalogEntry(status: "available" | "installed" | "update-available") {
	return {
		id: "org.reelvault.example",
		name: "Example",
		version: "2.0.0",
		category: "metadata" as const,
		status,
		repositoryId: "repo-1",
		repositoryName: "Official",
		installedVersion: null,
	};
}

describe("plugin catalog actions", () => {
	test("an allowed install keeps the install button enabled", () => {
		const view = render(
			<PluginCatalogDetailComponent
				entry={catalogEntry("available")}
				isBusy={false}
				install={{ allowed: true }}
				uninstall={{ allowed: true }}
				onInstall={noopVoid}
				onUninstall={noopVoid}
			/>,
		);

		expect((view.getByRole("button", { name: "Install" }) as HTMLButtonElement).disabled).toBe(false);
		expect(view.queryByText("This plugin is pinned to its installed version.")).toBeNull();
	});

	test("pinned and incompatible reasons disable the matching controls and stay visible", () => {
		const view = render(
			<PluginCatalogDetailComponent
				entry={catalogEntry("update-available")}
				isBusy={false}
				install={{ allowed: false, reason: "plugin.pinned" }}
				uninstall={{ allowed: false, reason: "plugin.incompatible" }}
				onInstall={noopVoid}
				onUninstall={noopVoid}
			/>,
		);

		const update = view.getByRole("button", { name: "Update" }) as HTMLButtonElement;
		expect(update.disabled).toBe(true);
		expect(view.getAllByText("This plugin is pinned to its installed version.").length).toBeGreaterThan(0);
		expect(view.getByText("This plugin cannot be changed in its current state.")).toBeTruthy();
	});
});
