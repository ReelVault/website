import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The dashboard polls its stats: a failed poll must not flip sections that
 * already hold data into their error states — only a read without data is
 * an error.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

let statsError: Error | null = null;
let statsData: Record<string, unknown> | undefined = { media: { totalSize: 0 }, workers: { active: 0, waiting: 0, failed: 0 } };
let librariesError: Error | null = null;
let librariesHasData = true;

function DashboardHeaderMarker() {
	return <div>dashboard header</div>;
}

function DashboardKpisMarker() {
	return <div>dashboard kpis</div>;
}

function DashboardResourcesMarker() {
	return <div>dashboard resources</div>;
}

function DashboardStorageMarker() {
	return <div>dashboard storage</div>;
}

function DashboardWorkersMarker() {
	return <div>dashboard workers</div>;
}

function DashboardAuditMarker() {
	return <div>dashboard audit</div>;
}

function DashboardLogsMarker() {
	return <div>dashboard logs</div>;
}

await mock.module("@/client/hooks/use-admin-stats", () => ({
	useAdminStats: () => ({
		data: statsData,
		error: statsError,
		isPending: statsData === undefined,
		refetch: () => Promise.resolve(),
	}),
}));
await mock.module("@/client/hooks/use-libraries", () => ({
	useAdminLibraries: () => ({
		libraries: [{ id: "lib-1", name: "Movies", type: "movies", paths: [], totalSize: 0 }],
		hasData: librariesHasData,
		isLoading: false,
		error: librariesError,
		refetch: () => Promise.resolve(),
	}),
}));
await mock.module("@/pages/admin/dashboard/components/dashboard-header", () => ({ DashboardHeader: DashboardHeaderMarker }));
await mock.module("@/pages/admin/dashboard/components/dashboard-kpi-stats", () => ({ DashboardKpiStats: DashboardKpisMarker }));
await mock.module("@/pages/admin/dashboard/components/dashboard-server-resources", () => ({
	DashboardServerResources: DashboardResourcesMarker,
}));
await mock.module("@/pages/admin/dashboard/components/dashboard-storage-breakdown", () => ({
	DashboardStorageBreakdown: DashboardStorageMarker,
}));
await mock.module("@/pages/admin/dashboard/components/dashboard-worker-queue", () => ({
	DashboardWorkerQueue: DashboardWorkersMarker,
}));
await mock.module("@/pages/admin/dashboard/components/dashboard-audit-feed", () => ({
	DashboardAuditFeed: DashboardAuditMarker,
}));
await mock.module("@/pages/admin/dashboard/components/dashboard-error-logs", () => ({
	DashboardErrorLogs: DashboardLogsMarker,
}));

const { default: AdminDashboardPage } = await import("@/pages/admin/dashboard/dashboard-page");

const STATS = { media: { totalSize: 0 }, workers: { active: 0, waiting: 0, failed: 0 } };

afterEach(() => {
	cleanup();
	statsError = null;
	statsData = STATS;
	librariesError = null;
	librariesHasData = true;
});
registerDomSuite(() => mock.restore());

describe("admin dashboard gates", () => {
	test("a failed stats poll with cached data keeps every section", () => {
		statsError = new Error("poll failed");
		librariesError = new Error("poll failed");
		const view = render(<AdminDashboardPage />);

		expect(view.getByText("dashboard header")).toBeTruthy();
		expect(view.getByText("dashboard kpis")).toBeTruthy();
		expect(view.getByText("dashboard resources")).toBeTruthy();
		expect(view.getByText("dashboard storage")).toBeTruthy();
		expect(view.queryByText("Could not fetch server data")).toBeNull();
	});

	test("a failed stats read without cached data shows the section errors", () => {
		statsError = new Error("load failed");
		statsData = undefined;
		librariesError = new Error("load failed");
		librariesHasData = false;
		const view = render(<AdminDashboardPage />);

		expect(view.getAllByText("Could not fetch server data").length).toBeGreaterThan(0);
		expect(view.queryByText("dashboard kpis")).toBeNull();
	});
});
