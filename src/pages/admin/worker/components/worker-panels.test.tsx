import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { TaskTrigger, WorkerJob, WorkerOperation, WorkerSummary } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");

const triggers: TaskTrigger[] = [
	{ id: "trigger-1", type: "daily", timeOfDay: "03:00" },
	{ id: "trigger-2", type: "interval", intervalMinutes: 60 },
];

const task: WorkerSummary = {
	id: "library-scan",
	name: "Library scan",
	description: "Scans every library",
	category: "library",
	concurrency: 1,
	timeoutMs: 60_000,
	stats: { workerId: "library-scan", concurrency: 1, timeoutMs: 60_000, waiting: 0, active: 0, completed: 0, failed: 0 },
	triggers,
	scheduleEnabled: true,
};

const job: WorkerJob = {
	id: "job-1",
	workerId: "library-scan",
	dependsOnTaskIds: [],
	status: "completed",
	priority: 1,
	attempts: 1,
	maxAttempts: 3,
	failure: null,
	runAt: "2026-01-01T10:00:00Z",
	completedAt: "2026-01-01T10:01:00Z",
	createdAt: "2026-01-01T10:00:00Z",
	updatedAt: "2026-01-01T10:01:00Z",
};

const operation: WorkerOperation = {
	id: "op-1",
	type: "library-scan",
	status: "completed",
	cancelRequested: false,
	totalItems: 1,
	pendingItems: 0,
	runningItems: 0,
	completedItems: 1,
	failedItems: 0,
	cancelledItems: 0,
	progressPercent: 100,
	etaMs: null,
	scanPhase: null,
	totalFiles: 0,
	analyzedFiles: 0,
	changedFiles: 0,
	skippedFiles: 0,
	failedFiles: 0,
	createdAt: "2026-01-01T10:00:00Z",
	updatedAt: "2026-01-01T10:01:00Z",
};

const OPERATION_ID = /ID: op-1/;

const saves: Array<{ taskId: string; triggers: TaskTrigger[] }> = [];
let refetchCount = 0;

await mock.module("@/client/hooks/use-admin-jobs", () => ({
	useAdminOperationJobs: () => ({
		items: [job],
		summary: { total: 1, pending: 0, running: 0, completed: 1, failed: 0, cancelled: 0 },
		totalPages: 1,
		total: 1,
		isLoading: false,
		isError: false,
		refetch: () => {
			refetchCount += 1;

			return Promise.resolve();
		},
		query: { error: null },
	}),
	useWorkerOperationActions: () => ({ retryJob: () => Promise.resolve(), retryingJobId: undefined }),
}));

const { TaskTriggersPanel } = await import("@/pages/admin/worker/components/task-triggers-panel");
const { WorkerOperationPanel } = await import("@/pages/admin/worker/components/worker-operation-panel");

afterEach(() => {
	saves.length = 0;
	refetchCount = 0;
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("worker inline panels", () => {
	test("task triggers are edited and saved without a dialog", async () => {
		let closed = 0;
		const view = render(
			<TaskTriggersPanel
				task={task}
				onClose={() => {
					closed += 1;
				}}
				onSave={(taskId, next) => {
					saves.push({ taskId, triggers: next });

					return Promise.resolve();
				}}
			/>,
		);

		expect(view.getByText("Configured rules (2)")).toBeTruthy();
		expect(view.queryByRole("dialog")).toBeNull();

		fireEvent.click(view.getAllByRole("button", { name: "Delete trigger Daily at 03:00" })[0] as HTMLElement);
		expect(view.queryByRole("button", { name: "Delete trigger" })).toBeNull();
		expect(view.getByText("Configured rules (1)")).toBeTruthy();

		await act(async () => {
			fireEvent.click(view.getByRole("button", { name: "Save schedule" }));
			await Promise.resolve();
		});

		expect(saves).toEqual([{ taskId: "library-scan", triggers: [{ id: "trigger-2", type: "interval", intervalMinutes: 60 }] }]);
		expect(closed).toBe(1);
	});

	test("triggers without server ids delete by row, one at a time, and save without an id", async () => {
		let closed = 0;
		const unsavedTask: WorkerSummary = {
			...task,
			triggers: [
				{ type: "daily", timeOfDay: "03:00" },
				{ type: "daily", timeOfDay: "03:00" },
			],
		};
		const view = render(
			<TaskTriggersPanel
				task={unsavedTask}
				onClose={() => (closed += 1)}
				onSave={(taskId, next) => {
					saves.push({ taskId, triggers: next });

					return Promise.resolve();
				}}
			/>,
		);

		expect(view.getByText("Configured rules (2)")).toBeTruthy();

		fireEvent.click(view.getAllByRole("button", { name: "Delete trigger Daily at 03:00" })[0] as HTMLElement);
		expect(view.getByText("Configured rules (1)")).toBeTruthy();

		await act(async () => {
			fireEvent.click(view.getByRole("button", { name: "Save schedule" }));
			await Promise.resolve();
		});

		expect(saves).toEqual([{ taskId: "library-scan", triggers: [{ type: "daily", timeOfDay: "03:00" }] }]);
		expect(saves[0]?.triggers[0] && "id" in saves[0].triggers[0]).toBe(false);
		expect(closed).toBe(1);
	});

	test("a trigger added in the panel is saved without an id for the server to assign", async () => {
		let closed = 0;
		const view = render(
			<TaskTriggersPanel
				task={task}
				onClose={() => (closed += 1)}
				onSave={(taskId, next) => {
					saves.push({ taskId, triggers: next });

					return Promise.resolve();
				}}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Add trigger" }));
		fireEvent.click(view.getByRole("button", { name: "Add rule" }));
		expect(view.getByText("Configured rules (3)")).toBeTruthy();

		await act(async () => {
			fireEvent.click(view.getByRole("button", { name: "Save schedule" }));
			await Promise.resolve();
		});

		expect(saves).toEqual([
			{
				taskId: "library-scan",
				triggers: [
					{ id: "trigger-1", type: "daily", timeOfDay: "03:00" },
					{ id: "trigger-2", type: "interval", intervalMinutes: 60 },
					{ type: "daily", timeOfDay: "03:00" },
				],
			},
		]);
		const added = saves[0]?.triggers[2];
		expect(added && "id" in added).toBe(false);
		expect(closed).toBe(1);
	});

	test("cancelling an inline trigger edit keeps the saved triggers untouched", () => {
		let closed = 0;
		const view = render(<TaskTriggersPanel task={task} onClose={() => (closed += 1)} onSave={() => Promise.resolve()} />);

		fireEvent.click(view.getByRole("button", { name: "Cancel" }));

		expect(saves).toEqual([]);
		expect(closed).toBe(1);
	});

	test("operation jobs render inline with refresh and close controls", () => {
		let closed = 0;
		const view = render(
			<WorkerOperationPanel
				operation={operation}
				workerTimeouts={new Map([["library-scan", 60_000]])}
				onClose={() => {
					closed += 1;
				}}
			/>,
		);

		expect(view.getByText(OPERATION_ID)).toBeTruthy();
		expect(view.getByText("1 jobs total")).toBeTruthy();
		expect(view.queryByRole("dialog")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Refresh" }));
		expect(refetchCount).toBe(1);

		fireEvent.click(view.getByRole("button", { name: "Close" }));
		expect(closed).toBe(1);
	});
});
