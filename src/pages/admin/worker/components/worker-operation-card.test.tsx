import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import type { WorkerOperation } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The operation card's copy button repeats on every card and is icon-only; it
 * must carry an accessible name, not just a hover `title`.
 */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterAll(() => unregisterDom());

const { cleanup, render } = await import("@testing-library/react");
const { WorkerOperationCard } = await import("@/pages/admin/worker/components/worker-operation-card");

afterEach(() => cleanup());

const operation = {
	id: "operation-1",
	type: "library-scan",
	status: "completed",
	cancelRequested: false,
	progressPercent: 100,
	totalItems: 2,
	completedItems: 2,
	pendingItems: 0,
	runningItems: 0,
	cancelledItems: 0,
	failedItems: 0,
	etaMs: null,
	createdAt: "2026-01-02T03:04:05.000Z",
	startedAt: null,
	completedAt: null,
} as unknown as WorkerOperation;

describe("worker operation card", () => {
	test("the operation-id copy button exposes its name", () => {
		const view = render(
			<WorkerOperationCard
				operation={operation}
				cancelling={false}
				onInspect={() => undefined}
				onCancel={() => Promise.resolve(undefined)}
			/>,
		);

		expect(view.getByRole("button", { name: "Copy operation ID" })).toBeTruthy();
	});
});
