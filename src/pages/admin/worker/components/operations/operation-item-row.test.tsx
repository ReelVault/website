import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { WorkerJob } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const NOW = Date.parse("2026-11-30T17:24:06.000Z");
const workerUtils = await import("@/pages/admin/worker/components/worker-utils");

await mock.module("@/pages/admin/worker/components/worker-utils", () => ({
	...workerUtils,
	useCurrentTime: () => NOW,
}));

const { cleanup, render } = await import("@testing-library/react");
const { OperationItemRow } = await import("@/pages/admin/worker/components/operations/operation-item-row");

const baseJob: WorkerJob = {
	id: "job-1",
	workerId: "trickplay-generate",
	dependsOnTaskIds: [],
	status: "pending",
	priority: 1,
	attempts: 1,
	maxAttempts: 2,
	failure: null,
	runAt: new Date(NOW + 65_000).toISOString(),
	createdAt: new Date(NOW - 5_000).toISOString(),
	updatedAt: new Date(NOW - 5_000).toISOString(),
};

function renderJob(job: WorkerJob, timeoutMs?: number, isExpanded = false) {
	return render(
		<table>
			<tbody>
				<OperationItemRow item={job} timeoutMs={timeoutMs} isExpanded={isExpanded} onToggleExpand={() => undefined} />
			</tbody>
		</table>,
	);
}

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("worker operation countdowns", () => {
	test("pending job starts in seconds, not milliseconds", () => {
		const view = renderJob(baseJob);

		expect(view.getByText("Starts in 1:05")).toBeTruthy();
	});

	test("overdue pending job never shows a negative countdown", () => {
		const view = renderJob({ ...baseJob, runAt: new Date(NOW - 10_767_000).toISOString() });

		expect(view.getByText("Starts in 0:00")).toBeTruthy();
	});

	test("both expanders report the collapsed state and carry no controls while collapsed", () => {
		const view = renderJob({ ...baseJob, error: "boom" });

		const chevron = view.getByRole("button", { name: "Expand details" });
		const textual = view.getByRole("button", { name: "Details" });

		expect(chevron.getAttribute("aria-expanded")).toBe("false");
		expect(textual.getAttribute("aria-expanded")).toBe("false");
		expect(chevron.getAttribute("aria-controls")).toBeNull();
		expect(textual.getAttribute("aria-controls")).toBeNull();
		expect(view.container.querySelector("#worker-job-details-job-1")).toBeNull();
	});

	test("both expanders report the expanded state and point at the details row", () => {
		const view = renderJob({ ...baseJob, error: "boom" }, undefined, true);

		const chevron = view.getByRole("button", { name: "Collapse details" });
		const textual = view.getByRole("button", { name: "Hide" });

		expect(chevron.getAttribute("aria-expanded")).toBe("true");
		expect(textual.getAttribute("aria-expanded")).toBe("true");
		expect(chevron.getAttribute("aria-controls")).toBe("worker-job-details-job-1");
		expect(textual.getAttribute("aria-controls")).toBe("worker-job-details-job-1");
		expect(view.container.querySelector("#worker-job-details-job-1")).toBeTruthy();
	});

	test("running job shows the remaining timeout in seconds", () => {
		const view = renderJob(
			{
				...baseJob,
				status: "running",
				startedAt: new Date(NOW - 15_000).toISOString(),
			},
			60_000,
		);

		expect(view.getByText("Remaining: 0:45")).toBeTruthy();
	});
});
