import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import type { WorkerOperation } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { adminKeys } from "@/client/utils/query-keys";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/** The purge endpoint answers 202 with the queued operation the hook then polls. */

const toasts: Array<{ level: string; message: string }> = [];
await mock.module("@/utils/toast-facade", () => ({
	toast: {
		success: (message: string) => {
			toasts.push({ level: "success", message });
		},
		error: (message: string) => {
			toasts.push({ level: "error", message });
		},
		info: (message: string) => {
			toasts.push({ level: "info", message });
		},
	},
}));

let purgeResponse: unknown;
let operationStatus: WorkerOperation["status"];
let operationUnreachable = false;
const operationPollIds: string[] = [];
const operationStatusById = new Map<string, WorkerOperation["status"]>();
const refreshQueueFailures = new Set<string>();
const metadataGetAllCalls: unknown[] = [];
const refreshCalls: string[] = [];
let refreshGate: Promise<void> | null = null;
let releaseRefreshGate: (() => void) | null = null;

await mockClientResource({
	admin: {
		sidecars: {
			deleteOrphanMetadata: () => Promise.resolve(purgeResponse),
		},
		workers: {
			getOperation: (operationId: string) => {
				operationPollIds.push(operationId);
				if (operationUnreachable) return Promise.reject(new Error("operation gone"));
				const status = operationStatusById.get(operationId) ?? operationStatus;

				return Promise.resolve({
					id: operationId,
					type: "metadata-orphans-purge",
					status,
					cancelRequested: false,
					totalItems: 1,
					pendingItems: 0,
					runningItems: operationStatus === "running" ? 1 : 0,
					completedItems: operationStatus === "completed" ? 1 : 0,
					failedItems: 0,
					cancelledItems: 0,
					progressPercent: operationStatus === "completed" ? 100 : 50,
					etaMs: null,
					scanPhase: null,
					totalFiles: 0,
					analyzedFiles: 0,
					changedFiles: 0,
					skippedFiles: 0,
					failedFiles: 0,
					createdAt: "2026-01-01T00:00:00.000Z",
					updatedAt: "2026-01-01T00:00:00.000Z",
				} satisfies WorkerOperation);
			},
		},
	},
	metadata: {
		refresh: async (metadataId: string) => {
			refreshCalls.push(metadataId);
			if (refreshGate) await refreshGate;
			if (refreshQueueFailures.has(metadataId)) throw new Error("queue failed");

			return { success: true, operationId: `op-${metadataId}`, status: "pending" as const };
		},
		list: (query: unknown) => {
			metadataGetAllCalls.push(query);

			return Promise.resolve({ data: [], total: 0, page: 1, limit: 20, totalPages: 0 });
		},
	},
});

beforeAll(() => ensureDom());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const { act, renderHook, waitFor } = await import("@testing-library/react");
const { adminMetadataQueryOptions, useAdminMetadata, useBulkRefreshMetadataImages } = await import("@/client/hooks/use-admin-metadata");

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: queryClient }, children);
}

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	purgeResponse = { success: true, operationId: "op-202", status: "pending" };
	operationStatus = "pending";
	operationUnreachable = false;
	operationPollIds.length = 0;
	operationStatusById.clear();
	refreshQueueFailures.clear();
	refreshCalls.length = 0;
	refreshGate = null;
	releaseRefreshGate = null;
	metadataGetAllCalls.length = 0;
	toasts.length = 0;
});

afterEach(() => {
	queryClient.clear();
});

test("a 202 purge polls its operation and refreshes the catalog when it completes", async () => {
	const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
	await waitFor(() => expect(result.current.data.data).toEqual([]));
	const listCallsBeforePurge = metadataGetAllCalls.length;

	await act(async () => {
		await result.current.deleteOrphans();
	});
	await waitFor(() => expect(operationPollIds).toContain("op-202"));

	expect(result.current.isDeletingOrphans).toBe(true);
	expect(result.current.orphanPurgeOperation?.progressPercent).toBe(50);
	expect(toasts.some((entry) => entry.level === "info")).toBe(true);

	operationStatus = "completed";
	await act(async () => {
		await queryClient.invalidateQueries({ queryKey: adminKeys.workerOperation("op-202") });
	});
	await waitFor(() => expect(result.current.isDeletingOrphans).toBe(false));
	await waitFor(() => expect(metadataGetAllCalls.length).toBeGreaterThan(listCallsBeforePurge));
	expect(toasts.some((entry) => entry.level === "success")).toBe(true);

	unmount();
});

/**
 * The bulk artwork refresh queues one operation per title (202). A title may
 * only count as refreshed once its operation completes — queueing alone must
 * never reach the success count the outcome reports.
 */
describe("bulk artwork refresh completion", () => {
	test("counts only operations that complete; a failed operation is a failure", async () => {
		operationStatusById.set("op-m1", "completed");
		operationStatusById.set("op-m2", "failed");
		const { result, unmount } = renderHook(() => useBulkRefreshMetadataImages(), { wrapper });

		let outcome: Awaited<ReturnType<typeof result.current.mutateAsync>> | undefined;
		await act(async () => {
			outcome = await result.current.mutateAsync(["m1", "m2"]);
		});

		expect(outcome).toEqual({ succeeded: 1, failed: 1 });
		unmount();
	});

	// The poll sleeps the production 2 s between status reads, so this one
	// legitimately takes ~4 s (two sleeps before the third failed read).
	test("an unreachable operation fails fast after the failure budget, with nobody leaving the page", async () => {
		operationUnreachable = true;
		const { result, unmount } = renderHook(() => useBulkRefreshMetadataImages(), { wrapper });

		let outcome: Awaited<ReturnType<typeof result.current.mutateAsync>> | undefined;
		await act(async () => {
			outcome = await result.current.mutateAsync(["m1"]);
		});

		expect(outcome).toEqual({ succeeded: 0, failed: 1 });
		expect(operationPollIds).toEqual(["op-m1", "op-m1", "op-m1"]);
		unmount();
	}, 15_000);

	test("leaving the page cancels the wait instead of counting the title as failed, and no further status reads follow", async () => {
		const { result, unmount } = renderHook(() => useBulkRefreshMetadataImages(), { wrapper });

		let outcomePromise: Promise<Awaited<ReturnType<typeof result.current.mutateAsync>>> | undefined;
		act(() => {
			outcomePromise = result.current.mutateAsync(["m1"]);
		});

		await waitFor(() => expect(operationPollIds).toContain("op-m1"));
		unmount();

		// The interrupted sleep settles the run promptly as abandoned — the
		// operation keeps running server-side, so nothing counts as failed.
		const outcome = await outcomePromise;
		expect(outcome).toEqual({ succeeded: 0, failed: 0 });
		const pollsAfterUnmount = operationPollIds.length;
		await new Promise((resolve) => {
			setTimeout(resolve, 150);
		});
		expect(operationPollIds).toHaveLength(pollsAfterUnmount);
	});

	test("leaving the page mid-queue sends no further queue requests for the chunk", async () => {
		refreshGate = new Promise<void>((resolve) => {
			releaseRefreshGate = resolve;
		});
		const { result, unmount } = renderHook(() => useBulkRefreshMetadataImages(), { wrapper });

		let outcomePromise: Promise<Awaited<ReturnType<typeof result.current.mutateAsync>>> | undefined;
		act(() => {
			outcomePromise = result.current.mutateAsync(["m1", "m2", "m3"]);
		});

		await waitFor(() => expect(refreshCalls).toEqual(["m1"]));
		unmount();
		releaseRefreshGate?.();

		const outcome = await outcomePromise;
		expect(outcome).toEqual({ succeeded: 0, failed: 0 });
		expect(refreshCalls).toEqual(["m1"]);
	});

	test("leaving the page after a queue failure shows no partial toast and returns a zero outcome", async () => {
		refreshGate = new Promise<void>((resolve) => {
			releaseRefreshGate = resolve;
		});
		refreshQueueFailures.add("m1");
		const { result, unmount } = renderHook(() => useBulkRefreshMetadataImages(), { wrapper });

		let outcomePromise: Promise<Awaited<ReturnType<typeof result.current.mutateAsync>>> | undefined;
		act(() => {
			outcomePromise = result.current.mutateAsync(["m1", "m2"]);
		});

		await waitFor(() => expect(refreshCalls).toEqual(["m1"]));
		unmount();
		releaseRefreshGate?.();

		const outcome = await outcomePromise;
		expect(outcome).toEqual({ succeeded: 0, failed: 0 });
		expect(toasts).toEqual([]);
	});

	test("a title that cannot be queued counts as failed while the queued one completes", async () => {
		refreshQueueFailures.add("m1");
		operationStatusById.set("op-m2", "completed");
		const { result, unmount } = renderHook(() => useBulkRefreshMetadataImages(), { wrapper });

		let outcome: Awaited<ReturnType<typeof result.current.mutateAsync>> | undefined;
		await act(async () => {
			outcome = await result.current.mutateAsync(["m1", "m2"]);
		});

		expect(outcome).toEqual({ succeeded: 1, failed: 1 });
		unmount();
	});
});

describe("admin-metadata-projection", () => {
	const getAllCalls = metadataGetAllCalls;

	describe("admin catalog projection", () => {
		test("asks only for the columns and badges the grid renders", async () => {
			const options = adminMetadataQueryOptions({ page: 1, pageSize: 20, search: "", sort: "recent" });
			await options.queryFn();

			expect(getAllCalls).toHaveLength(1);
			expect(getAllCalls[0]).toMatchObject({
				fields: "id,type,title,releaseDate,rating,images.imageType,images.data.id,images.data.updatedAt",
				include: ["images", "rating"],
				imageTypes: "poster",
				page: 1,
				limit: 20,
				sortBy: "createdAt",
				sortOrder: "desc",
			});
		});
	});
});
