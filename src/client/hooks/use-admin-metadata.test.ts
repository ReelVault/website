import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import type { WorkerOperation } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { adminKeys } from "@/client/utils/query-keys";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/** The purge endpoint answers 202 with an operation on new servers and 200 with a count on old ones. */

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
const operationPollIds: string[] = [];
const metadataGetAllCalls: unknown[] = [];

await mockClientResource({
	admin: {
		deleteOrphanMetadata: () => Promise.resolve(purgeResponse),
		getWorkerOperation: (operationId: string) => {
			operationPollIds.push(operationId);

			return Promise.resolve({
				id: operationId,
				type: "metadata-orphans-purge",
				status: operationStatus,
				cancelRequested: false,
				totalItems: 1,
				pendingItems: 0,
				runningItems: operationStatus === "running" ? 1 : 0,
				completedItems: operationStatus === "completed" ? 1 : 0,
				failedItems: 0,
				cancelledItems: 0,
				progressPercent: operationStatus === "completed" ? 100 : 50,
				etaMs: null,
				createdAt: "2026-01-01T00:00:00.000Z",
				updatedAt: "2026-01-01T00:00:00.000Z",
			} satisfies WorkerOperation);
		},
	},
	metadata: {
		getAll: (query: unknown) => {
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
const { adminMetadataQueryOptions, parseOrphanPurgeResponse, useAdminMetadata } = await import("@/client/hooks/use-admin-metadata");

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: queryClient }, children);
}

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	purgeResponse = { success: true, operationId: "op-202", status: "pending" };
	operationStatus = "pending";
	operationPollIds.length = 0;
	metadataGetAllCalls.length = 0;
	toasts.length = 0;
});

afterEach(() => {
	queryClient.clear();
});

test("accepts both the queued and the synchronous purge response", () => {
	expect(parseOrphanPurgeResponse({ success: true, operationId: "op-1", status: "pending" })).toEqual({ operationId: "op-1" });
	expect(parseOrphanPurgeResponse({ count: 2 })).toEqual({ count: 2 });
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

test("a legacy count response refreshes the catalog without polling an operation", async () => {
	purgeResponse = { count: 2 };
	const { result, unmount } = renderHook(() => useAdminMetadata(1, 20, ""), { wrapper });
	await waitFor(() => expect(result.current.data.data).toEqual([]));
	const listCallsBeforePurge = metadataGetAllCalls.length;

	await act(async () => {
		await result.current.deleteOrphans();
	});

	expect(operationPollIds).toEqual([]);
	expect(metadataGetAllCalls.length).toBeGreaterThan(listCallsBeforePurge);
	expect(result.current.isDeletingOrphans).toBe(false);
	expect(toasts.at(-1)?.level).toBe("success");

	unmount();
});

describe("admin-metadata-projection", () => {
	const getAllCalls = metadataGetAllCalls;

	describe("admin catalog projection", () => {
		test("asks only for the columns and badges the grid renders", async () => {
			const options = adminMetadataQueryOptions({ page: 1, pageSize: 20, search: "", sort: "recent" });
			await options.queryFn();

			expect(getAllCalls).toHaveLength(1);
			expect(getAllCalls[0]).toMatchObject({
				fields: "id,type,title,releaseDate,rating,matchScore,hasMissingTranslation,images.imageType,images.data.id,images.data.updatedAt",
				page: 1,
				limit: 20,
				sortBy: "createdAt",
				sortOrder: "desc",
			});
		});
	});
});
