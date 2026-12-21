import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { WorkerOperation } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let variant: "cached-error" | "cold-error" = "cached-error";
const job = { id: "job-1" };

await mock.module("@/client/hooks/use-admin-jobs", () => ({
	useAdminOperationJobs: () => ({
		items: variant === "cached-error" ? [job] : [],
		summary: { total: 1, pending: 0, running: 0, completed: 1, failed: 0, cancelled: 0 },
		totalPages: 1,
		total: 1,
		isLoading: false,
		isError: true,
		refetch: () => Promise.resolve(),
		query: {
			data: variant === "cached-error" ? { data: [job] } : undefined,
			error: new Error("poll failed"),
		},
	}),
	useWorkerOperationActions: () => ({ retryJob: () => Promise.resolve(), retryingJobId: undefined }),
}));

function OperationFilterBarStub() {
	return null;
}
function OperationItemRowStub({ item }: { item: { id: string } }) {
	return (
		<tr>
			<td data-testid="job-row">{item.id}</td>
		</tr>
	);
}
function AdminSectionStub({ children }: { children: React.ReactNode }) {
	return <section>{children}</section>;
}

await mock.module("@/pages/admin/worker/components/operations/operation-filter-bar", () => ({
	OperationFilterBar: OperationFilterBarStub,
}));
await mock.module("@/pages/admin/worker/components/operations/operation-item-row", () => ({
	OperationItemRow: OperationItemRowStub,
}));
await mock.module("@/pages/admin/admin-ui", () => ({
	AdminSection: AdminSectionStub,
}));

const { cleanup, render } = await import("@testing-library/react");
const { WorkerOperationPanel } = await import("@/pages/admin/worker/components/worker-operation-panel");

const operation: WorkerOperation = {
	id: "op-1",
	type: "library-scan",
	status: "running",
	cancelRequested: false,
	totalItems: 1,
	pendingItems: 1,
	runningItems: 0,
	completedItems: 0,
	failedItems: 0,
	cancelledItems: 0,
	progressPercent: 0,
	etaMs: null,
	scanPhase: null,
	totalFiles: 0,
	analyzedFiles: 0,
	changedFiles: 0,
	skippedFiles: 0,
	failedFiles: 0,
	createdAt: "2026-01-01T10:00:00Z",
	updatedAt: "2026-01-01T10:00:00Z",
};

afterEach(() => {
	cleanup();
	variant = "cached-error";
});
afterAll(() => mock.restore());
registerDomSuite();

describe("worker operation panel", () => {
	test("a failed poll keeps the cached jobs table on screen", () => {
		const view = render(<WorkerOperationPanel operation={operation} workerTimeouts={new Map()} onClose={() => undefined} />);

		expect(view.getByTestId("job-row").textContent).toBe("job-1");
		expect(view.queryByText("Could not load data")).toBeNull();
	});

	test("a failure without cached data still shows the error state", () => {
		variant = "cold-error";
		const view = render(<WorkerOperationPanel operation={operation} workerTimeouts={new Map()} onClose={() => undefined} />);

		expect(view.queryByTestId("job-row")).toBeNull();
		expect(view.getByText("Could not load data")).toBeTruthy();
	});
});
