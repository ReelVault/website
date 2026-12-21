import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The KPI strip hides only when there is nothing cached to total. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { WorkerStatsSummaryKpis } = await import("@/pages/admin/worker/components/worker-stats-summary-kpis");

const TOTALS = { waiting: 2, active: 1, completed: 5, failed: 0 };

afterEach(() => cleanup());
afterAll(() => unregisterDom());

describe("worker stats summary KPIs", () => {
	test("a failed poll with cached totals keeps the strip visible", () => {
		const view = render(<WorkerStatsSummaryKpis totals={TOTALS} isLoading={false} isError hasData />);

		expect(view.getByText("Queued")).toBeTruthy();
		expect(view.getByText("Finished")).toBeTruthy();
		expect(view.container.textContent).toContain("5");
	});

	test("a failed first read without data still hides the strip", () => {
		const view = render(<WorkerStatsSummaryKpis totals={TOTALS} isLoading={false} isError hasData={false} />);

		expect(view.queryByText("Queued")).toBeNull();
		expect(view.container.textContent).toBe("");
	});
});
