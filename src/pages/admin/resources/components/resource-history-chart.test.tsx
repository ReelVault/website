import { afterAll, afterEach, describe, expect, test } from "bun:test";

import type { AdminResourcesResponseHistoryItem } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The chart plots the SDK history item's cpu/memory/disk numbers directly — no pre-contract field names. */

overwriteGetLocale(() => "en");
ensureDom();

const { cleanup, render } = await import("@testing-library/react");
const { ResourceHistoryChart } = await import("@/pages/admin/resources/components/resource-history-chart");

afterEach(() => cleanup());
afterAll(() => unregisterDom());

const history: AdminResourcesResponseHistoryItem[] = [
	{ id: 1, timestamp: "2026-01-01T00:00:00.000Z", cpu: 10, memory: 20, disk: 30, pressure: "low" },
	{ id: 2, timestamp: "2026-01-01T01:00:00.000Z", cpu: 50, memory: 60, disk: 70, pressure: "medium" },
	{ id: 3, timestamp: "2026-01-01T02:00:00.000Z", cpu: 90, memory: 40, disk: 80, pressure: "high" },
];

describe("resource history chart", () => {
	test("plots the contract cpu/memory/disk series", () => {
		const view = render(<ResourceHistoryChart history={history} />);

		const lines = view.container.querySelectorAll("polyline");
		expect(lines.length).toBe(3);
		// One shared 0-100 scale: y = 100 - value, x spread over the samples.
		expect(lines[0]?.getAttribute("points")).toBe("0,90 50,50 100,10");
		expect(lines[1]?.getAttribute("points")).toBe("0,80 50,40 100,60");
		expect(lines[2]?.getAttribute("points")).toBe("0,70 50,30 100,20");
	});
});
