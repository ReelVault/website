import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { adminKeys } from "@/client/utils/query-keys";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * Worker operation views are driven by realtime events, so their lists and
 * headers do not poll while healthy. The per-job lists keep their gated poll:
 * per-job percent is not carried by the progress invalidation.
 */

beforeAll(() => ensureDom());

await mockClientResource({
	admin: {
		workers: {
			listOperations: () => Promise.resolve({ data: [], total: 0, page: 1, limit: 50, totalPages: 0 }),
			getOperation: (id: string) =>
				Promise.resolve({
					id,
					type: "library-scan",
					status: "running",
					cancelRequested: false,
					totalItems: 10,
					pendingItems: 0,
					runningItems: 1,
					completedItems: 0,
					failedItems: 0,
					cancelledItems: 0,
					progressPercent: 10,
					etaMs: null,
					createdAt: "2026-01-01T00:00:00.000Z",
					updatedAt: "2026-01-01T00:00:00.000Z",
				}),
			listOperationJobs: () =>
				Promise.resolve({
					data: [],
					summary: { total: 0, pending: 0, running: 0, completed: 0, failed: 0, cancelled: 0 },
					total: 0,
					page: 1,
					limit: 50,
					totalPages: 0,
				}),
		},
	},
});

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { useAdminActiveOperations, useAdminJobs, useAdminOperationJobs } = await import("@/client/hooks/use-admin-jobs");

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: queryClient }, children);
}

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
	cleanup();
	queryClient.clear();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

interface FakeQuery {
	state: { fetchFailureCount: number; data: unknown };
}
type IntervalFn = (query: FakeQuery) => number | false;

function intervalFor(queryKey: readonly unknown[]): IntervalFn {
	const query = queryClient.getQueryCache().find({ queryKey: [...queryKey] });
	const interval = (query?.options as { refetchInterval?: unknown } | undefined)?.refetchInterval as IntervalFn | undefined;
	expect(typeof interval).toBe("function");

	return interval as IntervalFn;
}

const at = (interval: IntervalFn, fetchFailureCount: number, data?: unknown): number | false =>
	interval({ state: { fetchFailureCount, data } });

describe("admin worker polling", () => {
	test("active operations never poll while healthy; failures back off slowly, then stop", async () => {
		const { result } = renderHook(() => useAdminActiveOperations(), { wrapper });

		await waitFor(() => expect(result.current.data).toBeDefined());

		const interval = intervalFor(adminKeys.workerOperations({ page: 1, limit: 50, status: "active" }));
		expect(at(interval, 0, { data: [{ status: "running" }] })).toBe(false);
		expect(at(interval, 2, { data: [{ status: "running" }] })).toBe(30_000);
		expect(at(interval, 3, { data: [{ status: "running" }] })).toBe(false);
	});

	test("active operations stay off with autoRefresh disabled, even after failures", async () => {
		const { result } = renderHook(() => useAdminActiveOperations(false), { wrapper });

		await waitFor(() => expect(result.current.data).toBeDefined());

		const interval = intervalFor(adminKeys.workerOperations({ page: 1, limit: 50, status: "active" }));
		expect(at(interval, 0)).toBe(false);
		expect(at(interval, 2)).toBe(false);
	});

	test("the operations list and the single-operation header never poll while healthy", async () => {
		const { result } = renderHook(() => useAdminJobs("op-1"), { wrapper });

		await waitFor(() => expect(result.current.operation?.status).toBe("running"));

		const listInterval = intervalFor(adminKeys.workerOperations({ page: 1, limit: 25, status: undefined }));
		expect(at(listInterval, 0, { data: [{ status: "running" }] })).toBe(false);
		expect(at(listInterval, 2)).toBe(30_000);
		expect(at(listInterval, 3)).toBe(false);

		const headerInterval = intervalFor(adminKeys.workerOperation("op-1"));
		expect(at(headerInterval, 0, { status: "running" })).toBe(false);
		expect(at(headerInterval, 2)).toBe(30_000);
		expect(at(headerInterval, 3)).toBe(false);
	});

	test("per-job lists keep their gated poll while jobs run", async () => {
		const jobs = renderHook(() => useAdminJobs("op-1"), { wrapper });

		await waitFor(() => expect(jobs.result.current.operation?.status).toBe("running"));

		const itemsInterval = intervalFor(adminKeys.workerOperationJobs("op-1"));
		expect(at(itemsInterval, 0)).toBe(5_000);
		expect(at(itemsInterval, 2)).toBe(30_000);
		expect(at(itemsInterval, 3)).toBe(false);

		jobs.unmount();

		const standalone = renderHook(() => useAdminOperationJobs("op-1"), { wrapper });
		await waitFor(() => expect(standalone.result.current.isLoading).toBe(false));

		const standaloneInterval = intervalFor(adminKeys.workerOperationJobs("op-1", {}));
		expect(at(standaloneInterval, 0, { data: [{ status: "running" }] })).toBe(5_000);
		expect(at(standaloneInterval, 0, { data: [{ status: "completed" }] })).toBe(false);
		expect(at(standaloneInterval, 2, { data: [{ status: "running" }] })).toBe(30_000);
		expect(at(standaloneInterval, 3, { data: [{ status: "running" }] })).toBe(false);
	});
});
