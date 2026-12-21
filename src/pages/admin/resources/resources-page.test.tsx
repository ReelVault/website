import { afterEach, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import type { ReactNode } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The resources export goes through the SDK's raw `exportResources` with the
 * selected window and format, saved by the shared blob helper.
 */

ensureDom();
overwriteGetLocale(() => "en");

const exportCalls: Array<{ hours?: number; format?: string } | undefined> = [];

await mock.module("@/client/hooks/use-admin-resources", () => ({
	useAdminResources: () => ({
		data: { current: {}, history: [] },
		isPending: false,
		isError: false,
		error: null,
		isFetching: false,
		refetch: () => Promise.resolve(),
	}),
}));

function TestAdminPageHeader({ actions }: { actions?: ReactNode }) {
	return <div>{actions}</div>;
}

function TestAdminSection({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

await mock.module("@/pages/admin/admin-ui", () => ({ AdminPageHeader: TestAdminPageHeader, AdminSection: TestAdminSection }));
const STUB_COMPONENTS: Record<string, string> = {
	"ffmpeg-hwaccel-diagnostics": "FfmpegHwaccelDiagnostics",
	"resource-aggregates-section": "ResourceAggregatesGrid",
	"resource-alerts-section": "ResourceAlertsSection",
	"resource-cache-stats": "ResourceCacheStats",
	"resource-config-section": "ResourceConfigSection",
	"resource-history-chart": "ResourceHistoryChart",
	"resource-metrics-grid": "ResourceMetricsGrid",
	"server-rescue-status": "ServerRescueStatus",
	"system-cpu-info": "SystemCpuInfo",
	"worker-allocations": "WorkerAllocations",
};
for (const [name, exportName] of Object.entries(STUB_COMPONENTS)) {
	await mock.module(`@/pages/admin/resources/components/${name}`, () => ({ [exportName]: () => null }));
}

await mockClientResource({
	admin: {
		logs: {
			exportResources: (query?: { hours?: number; format?: "csv" | "json" }) => {
				exportCalls.push(query);

				return Promise.resolve(
					new Response("metrics", {
						headers: { "content-disposition": `attachment; filename="resources-24h.${query?.format === "json" ? "json" : "csv"}"` },
					}),
				);
			},
		},
	},
});

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { default: AdminResourcesPage } = await import("./resources-page");

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
let clickedLinks: Array<{ href: string; download: string }> = [];
let clickSpy: { mockRestore: () => void } | undefined;

beforeAll(() => ensureDom());
beforeEach(() => {
	ensureDom();
	exportCalls.length = 0;
	clickedLinks = [];

	Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: () => "blob:resources-export" });
	Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: () => undefined });
	clickSpy = spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
		clickedLinks.push({ href: this.href, download: this.download });
	});
});
afterEach(() => {
	clickSpy?.mockRestore();
	cleanup();
});
registerDomSuite(() => {
	if (originalCreateObjectURL) Object.defineProperty(URL, "createObjectURL", originalCreateObjectURL);
	else Reflect.deleteProperty(URL, "createObjectURL");
	if (originalRevokeObjectURL) Object.defineProperty(URL, "revokeObjectURL", originalRevokeObjectURL);
	else Reflect.deleteProperty(URL, "revokeObjectURL");
	mock.restore();
});

describe("admin resources export", () => {
	test("exports CSV for the selected 24h window through the SDK", async () => {
		const view = render(<AdminResourcesPage />);

		fireEvent.click(view.getByRole("button", { name: m.admin_resources_export_csv() }));

		await waitFor(() => expect(clickedLinks).toHaveLength(1));
		expect(exportCalls).toEqual([{ format: "csv", hours: 24 }]);
		expect(clickedLinks[0]?.download).toBe("resources-24h.csv");
	});

	test("exports JSON through the SDK", async () => {
		const view = render(<AdminResourcesPage />);

		fireEvent.click(view.getByRole("button", { name: m.admin_resources_export_json() }));

		await waitFor(() => expect(clickedLinks).toHaveLength(1));
		expect(exportCalls).toEqual([{ format: "json", hours: 24 }]);
		expect(clickedLinks[0]?.download).toBe("resources-24h.json");
	});
});
