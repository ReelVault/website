import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";
import type { WorkerOperation } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { adminKeys, metadataKeys } from "@/client/utils/query-keys";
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
const refreshRateLimited = new Set<string>();
const refreshAuthFailures = new Set<string>();
const refreshServerFailures = new Set<string>();
const metadataGetAllCalls: unknown[] = [];
const refreshCalls: string[] = [];
const refreshBodies: unknown[] = [];
let metadataListPages: Record<number, string[]> | null = null;
let metadataListTotalPages = 0;
const metadataListFailPages = new Set<number>();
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
		refresh: async (metadataId: string, body?: unknown) => {
			refreshCalls.push(metadataId);
			refreshBodies.push(body);
			if (refreshGate) await refreshGate;
			if (refreshRateLimited.has(metadataId)) throw new ReelVaultError(429, "Too Many Requests", {}, "https://reelvault.test/v1/metadata");
			if (refreshAuthFailures.has(metadataId)) throw new ReelVaultError(401, "Unauthorized", {}, "https://reelvault.test/v1/metadata");
			if (refreshServerFailures.has(metadataId))
				throw new ReelVaultError(500, "Internal Server Error", {}, "https://reelvault.test/v1/metadata");
			if (refreshQueueFailures.has(metadataId)) throw new Error("queue failed");

			return { success: true, operationId: `op-${metadataId}`, status: "pending" as const };
		},
		list: (query: unknown) => {
			metadataGetAllCalls.push(query);

			if (metadataListPages) {
				const pageValue = (query as { page?: unknown }).page;
				const pageNumber = typeof pageValue === "number" ? pageValue : 1;
				if (metadataListFailPages.has(pageNumber)) return Promise.reject(new Error("catalog page failed"));

				return Promise.resolve({
					data: (metadataListPages[pageNumber] ?? []).map((id) => ({ id })),
					// The real envelope's total counts every title, not pages.
					total: Object.values(metadataListPages).reduce((sum, ids) => sum + ids.length, 0),
					page: pageNumber,
					limit: 500,
					totalPages: metadataListTotalPages,
				});
			}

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
	refreshRateLimited.clear();
	refreshAuthFailures.clear();
	refreshServerFailures.clear();
	metadataListFailPages.clear();
	refreshCalls.length = 0;
	refreshBodies.length = 0;
	metadataListPages = null;
	metadataListTotalPages = 0;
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

/**
 * The 1.7 contract has no bulk or refresh-all route, so the header actions fan
 * out over the per-title refresh (`scope: "all"`): refresh-all pages the whole
 * catalog, refresh-flagged takes the flagged subset. A title that cannot be
 * queued is counted in the partial-failure toast, never silently dropped.
 * The first 429 stops the sweep and the unqueued remainder is reported as
 * rate-limited, not failed; an auth refusal or three consecutive failures
 * stop it too, with the unattempted titles (later catalog pages included)
 * reported as not attempted; a catalog page that fails to load mid-sweep
 * reports the titles queued so far instead of losing them.
 */
describe("bulk metadata refresh queueing", () => {
	test("refresh-all queues a full refresh for every title across catalog pages", async () => {
		metadataListPages = { 1: ["m1", "m2"], 2: ["m3"] };
		metadataListTotalPages = 2;
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));
		metadataGetAllCalls.length = 0;
		const invalidations = spyOn(queryClient, "invalidateQueries");

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(outcome).toEqual({ queued: 3, failed: 0, rateLimited: 0, notAttempted: 0, incomplete: false });
		const idReads = metadataGetAllCalls.filter((query) => (query as { fields?: unknown }).fields === "id");
		expect(idReads.map((query) => (query as { page?: unknown }).page)).toEqual([1, 2]);
		expect(idReads.map((query) => (query as { limit?: unknown }).limit)).toEqual([500, 500]);
		expect(refreshCalls).toEqual(["m1", "m2", "m3"]);
		expect(refreshBodies).toEqual([{ scope: "all" }, { scope: "all" }, { scope: "all" }]);
		expect(toasts.some((entry) => entry.level === "success")).toBe(true);
		expect(invalidations).toHaveBeenCalledWith({ queryKey: metadataKeys.all });
		unmount();
	});

	test("refresh-all on an empty catalog queues nothing and informs instead of erroring", async () => {
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));
		const invalidations = spyOn(queryClient, "invalidateQueries");

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(outcome).toEqual({ queued: 0, failed: 0, rateLimited: 0, notAttempted: 0, incomplete: false });
		expect(refreshCalls).toEqual([]);
		expect(toasts.some((entry) => entry.level === "info")).toBe(true);
		expect(toasts.some((entry) => entry.level === "error")).toBe(false);
		expect(toasts.some((entry) => entry.level === "success")).toBe(false);
		expect(invalidations).not.toHaveBeenCalledWith({ queryKey: metadataKeys.all });
		unmount();
	});

	test("refresh-flagged queues a full refresh for the flagged titles", async () => {
		metadataListPages = { 1: ["m1", "m2"] };
		metadataListTotalPages = 1;
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));
		const invalidations = spyOn(queryClient, "invalidateQueries");

		let outcome: Awaited<ReturnType<typeof result.current.refreshMissingTranslations>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshMissingTranslations();
		});

		expect(outcome).toEqual({ queued: 2, failed: 0, rateLimited: 0, notAttempted: 0 });
		expect(refreshCalls).toEqual(["m1", "m2"]);
		expect(refreshBodies).toEqual([{ scope: "all" }, { scope: "all" }]);
		expect(toasts.some((entry) => entry.level === "success")).toBe(true);
		expect(invalidations).toHaveBeenCalledWith({ queryKey: metadataKeys.adminAll() });
		unmount();
	});

	test("refresh-flagged with no flagged titles queues nothing and says so", async () => {
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));
		const invalidations = spyOn(queryClient, "invalidateQueries");

		let outcome: Awaited<ReturnType<typeof result.current.refreshMissingTranslations>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshMissingTranslations();
		});

		expect(outcome).toEqual({ queued: 0, failed: 0, rateLimited: 0, notAttempted: 0 });
		expect(refreshCalls).toEqual([]);
		expect(toasts.some((entry) => entry.level === "success")).toBe(true);
		expect(toasts.some((entry) => entry.level === "error")).toBe(false);
		expect(invalidations).not.toHaveBeenCalledWith({ queryKey: metadataKeys.adminAll() });
		unmount();
	});

	test("a title that cannot be queued is counted failed while the rest still queue", async () => {
		metadataListPages = { 1: ["m1", "m2", "m3"] };
		metadataListTotalPages = 1;
		refreshQueueFailures.add("m2");
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));

		let outcome: Awaited<ReturnType<typeof result.current.refreshMissingTranslations>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshMissingTranslations();
		});

		expect(outcome).toEqual({ queued: 2, failed: 1, rateLimited: 0, notAttempted: 0 });
		expect(refreshCalls).toEqual(["m1", "m2", "m3"]);
		expect(toasts.some((entry) => entry.level === "error")).toBe(true);
		expect(toasts.some((entry) => entry.level === "success")).toBe(false);
		unmount();
	});

	test("refresh-all counts a title that cannot be queued as failed and still invalidates", async () => {
		metadataListPages = { 1: ["m1", "m2", "m3"] };
		metadataListTotalPages = 1;
		refreshQueueFailures.add("m2");
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));
		const invalidations = spyOn(queryClient, "invalidateQueries");

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(outcome).toEqual({ queued: 2, failed: 1, rateLimited: 0, notAttempted: 0, incomplete: false });
		expect(refreshCalls).toEqual(["m1", "m2", "m3"]);
		expect(toasts.some((entry) => entry.level === "error")).toBe(true);
		expect(toasts.some((entry) => entry.level === "success")).toBe(false);
		expect(invalidations).toHaveBeenCalledWith({ queryKey: metadataKeys.all });
		unmount();
	});

	test("the first rate limit stops the sweep and the unqueued rest is rate-limited, not failed", async () => {
		metadataListPages = { 1: ["m1", "m2", "m3"] };
		metadataListTotalPages = 1;
		refreshRateLimited.add("m2");
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));
		const invalidations = spyOn(queryClient, "invalidateQueries");

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(outcome).toEqual({ queued: 1, failed: 0, rateLimited: 2, notAttempted: 0, incomplete: false });
		// m3 is never attempted: the sweep stopped at the refused title.
		expect(refreshCalls).toEqual(["m1", "m2"]);
		expect(toasts.some((entry) => entry.level === "error" && entry.message.includes("Rate limit reached"))).toBe(true);
		expect(toasts.some((entry) => entry.level === "success")).toBe(false);
		expect(invalidations).toHaveBeenCalledWith({ queryKey: metadataKeys.all });
		unmount();
	});

	test("an auth refusal stops the sweep at once and the rest is not attempted, not failed", async () => {
		metadataListPages = { 1: ["m1", "m2", "m3", "m4"] };
		metadataListTotalPages = 1;
		refreshAuthFailures.add("m2");
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));

		let outcome: Awaited<ReturnType<typeof result.current.refreshMissingTranslations>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshMissingTranslations();
		});

		// m3 and m4 are never attempted: an expired session must not be retried title by title.
		expect(refreshCalls).toEqual(["m1", "m2"]);
		expect(outcome).toEqual({ queued: 1, failed: 1, rateLimited: 0, notAttempted: 2 });
		expect(toasts.some((entry) => entry.level === "error" && entry.message.includes("not attempted"))).toBe(true);
		expect(toasts.some((entry) => entry.level === "success")).toBe(false);
		unmount();
	});

	test("three consecutive server failures stop the sweep; successes reset the count", async () => {
		metadataListPages = { 1: ["m1", "m2", "m3", "m4", "m5", "m6"] };
		metadataListTotalPages = 1;
		refreshServerFailures.add("m1");
		refreshServerFailures.add("m2");
		refreshServerFailures.add("m3");
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(refreshCalls).toEqual(["m1", "m2", "m3"]);
		expect(outcome).toEqual({ queued: 0, failed: 3, rateLimited: 0, notAttempted: 3, incomplete: false });
		expect(toasts.some((entry) => entry.level === "error" && entry.message.includes("not attempted"))).toBe(true);
		unmount();
	});

	test("isolated failures separated by successes never stop the sweep", async () => {
		metadataListPages = { 1: ["m1", "m2", "m3", "m4", "m5", "m6"] };
		metadataListTotalPages = 1;
		for (const id of ["m1", "m2", "m4", "m5"]) refreshServerFailures.add(id);
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(refreshCalls).toEqual(["m1", "m2", "m3", "m4", "m5", "m6"]);
		expect(outcome).toEqual({ queued: 2, failed: 4, rateLimited: 0, notAttempted: 0, incomplete: false });
		unmount();
	});

	test("the consecutive-failure count carries across catalog pages", async () => {
		metadataListPages = { 1: ["m1", "m2"], 2: ["m3", "m4", "m5"] };
		metadataListTotalPages = 2;
		refreshServerFailures.add("m1");
		refreshServerFailures.add("m2");
		refreshServerFailures.add("m3");
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(refreshCalls).toEqual(["m1", "m2", "m3"]);
		// m4 and m5 sit on the second page and were never attempted.
		expect(outcome).toEqual({ queued: 0, failed: 3, rateLimited: 0, notAttempted: 2, incomplete: false });
		unmount();
	});

	test("a rate limit on an early page reports the remainder of every later page too", async () => {
		metadataListPages = { 1: ["m1", "m2"], 2: ["m3", "m4"], 3: ["m5"] };
		metadataListTotalPages = 3;
		refreshRateLimited.add("m2");
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(refreshCalls).toEqual(["m1", "m2"]);
		// The refused m2 plus the three titles on the later pages.
		expect(outcome).toEqual({ queued: 1, failed: 0, rateLimited: 4, notAttempted: 0, incomplete: false });
		unmount();
	});

	test("an auth refusal on an early page reports the titles on every later page as not attempted", async () => {
		metadataListPages = { 1: ["m1", "m2"], 2: ["m3", "m4"], 3: ["m5"] };
		metadataListTotalPages = 3;
		refreshAuthFailures.add("m2");
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(refreshCalls).toEqual(["m1", "m2"]);
		expect(outcome).toEqual({ queued: 1, failed: 1, rateLimited: 0, notAttempted: 3, incomplete: false });
		unmount();
	});

	test("an auth refusal on a page's last title still stops before the next page", async () => {
		metadataListPages = { 1: ["m1", "m2"], 2: ["m3"] };
		metadataListTotalPages = 2;
		refreshAuthFailures.add("m2");
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(refreshCalls).toEqual(["m1", "m2"]);
		expect(outcome).toEqual({ queued: 1, failed: 1, rateLimited: 0, notAttempted: 1, incomplete: false });
		unmount();
	});

	test("refresh-all reports the queued titles when a later catalog page fails to load", async () => {
		metadataListPages = { 1: ["m1", "m2"], 2: ["m3"] };
		metadataListTotalPages = 2;
		metadataListFailPages.add(2);
		const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));
		const invalidations = spyOn(queryClient, "invalidateQueries");

		let outcome: Awaited<ReturnType<typeof result.current.refreshAllMetadata>> | undefined;
		await act(async () => {
			outcome = await result.current.refreshAllMetadata();
		});

		expect(outcome).toEqual({ queued: 2, failed: 0, rateLimited: 0, notAttempted: 0, incomplete: true });
		expect(refreshCalls).toEqual(["m1", "m2"]);
		expect(toasts.some((entry) => entry.level === "error")).toBe(true);
		expect(toasts.some((entry) => entry.level === "success")).toBe(false);
		expect(invalidations).toHaveBeenCalledWith({ queryKey: metadataKeys.all });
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
