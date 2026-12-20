import { afterEach, beforeAll, beforeEach, describe, expect, it, mock, test } from "bun:test";
import { ReelVaultError } from "@reelvault/sdk/client";
import { hashKey, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/** Bulk actions use one bounded server request per 50 ids; a failed bulk request fails the action — there is no per-item fallback. */

beforeAll(() => ensureDom());

const bulkCalls: Array<{ action: string; ids: string[] }> = [];
const listCalls: unknown[] = [];
const QUOTA = { usedBytes: 345, maxBytes: 999 };
let bulkResult: () => Promise<{
	dryRun: boolean;
	summary: { ok: number; failed: number; skipped: number };
	results: Array<{ id: string; status: string; code?: string }>;
}> = () =>
	Promise.resolve({
		dryRun: false,
		summary: { ok: 1, failed: 0, skipped: 0 },
		results: [{ id: "job-1", status: "ok" }],
	});
const perItemCalls: string[] = [];
const smartPlanCalls: unknown[] = [];

await mockClientResource({
	downloads: {
		list: (query?: unknown) => {
			listCalls.push(query);

			return Promise.resolve({
				page: 1,
				limit: 25,
				total: 1,
				totalPages: 1,
				hasMore: false,
				quota: QUOTA,
				data: [{ id: "job-1", status: "processing", progressPercent: 40 }],
			});
		},
		getDownloadStatus: (jobId: string) => Promise.resolve({ id: jobId, status: "completed" }),
		getSmartPlan: (query: unknown) => {
			smartPlanCalls.push(query);

			return Promise.resolve({ progress: 0, downloaded: 0, total: 0, queue: [] });
		},
		bulkCancel: (ids: string[]) => {
			bulkCalls.push({ action: "cancel", ids });

			return bulkResult();
		},
		bulkRetry: (ids: string[]) => {
			bulkCalls.push({ action: "retry", ids });

			return bulkResult();
		},
		bulkDelete: (ids: string[]) => {
			bulkCalls.push({ action: "delete", ids });

			return bulkResult();
		},
		delete: (jobId: string) => {
			perItemCalls.push(`delete:${jobId}`);

			return Promise.resolve({ success: true });
		},
		retry: (jobId: string) => {
			perItemCalls.push(`retry:${jobId}`);

			return Promise.resolve({});
		},
		cancel: (jobId: string) => {
			perItemCalls.push(`cancel:${jobId}`);

			return Promise.resolve({ success: true });
		},
	},
});

await mock.module("@/utils/toast-facade", () => ({ toast: { success: mock(), error: mock() } }));

const {
	adminDownloadJobsQueryOptions,
	defaultDownloadsListParams,
	downloadListQuery,
	useDownloadBulkAction,
	useDownloadJobStatus,
	useSmartDownloadPlan,
	useUserDownloadQuota,
	useUserDownloads,
	userDownloadsQueryOptions,
} = await import("@/client/hooks/use-downloads");
const { downloadKeys } = await import("@/client/utils/query-keys");

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
	bulkCalls.length = 0;
	listCalls.length = 0;
	perItemCalls.length = 0;
	smartPlanCalls.length = 0;
	bulkResult = () =>
		Promise.resolve({ dryRun: false, summary: { ok: 1, failed: 0, skipped: 0 }, results: [{ id: "job-1", status: "ok" }] });
});
afterEach(() => {
	queryClient.clear();
	cleanup();
});
registerDomSuite(() => {
	mock.restore();
});

describe("download job status polling", () => {
	test("never polls while healthy (realtime drives updates); failures back off slowly, then stop", async () => {
		const { result } = renderHook(() => useDownloadJobStatus("job-1"), { wrapper });

		await waitFor(() => expect(result.current.data?.status).toBe("completed"));

		const query = queryClient.getQueryCache().find({ queryKey: downloadKeys.status("job-1") });
		const interval = (query?.options as { refetchInterval?: unknown } | undefined)?.refetchInterval as
			| ((fake: { state: { fetchFailureCount: number; data: { status: string } | undefined } }) => number | false)
			| undefined;
		expect(typeof interval).toBe("function");

		const at = (fetchFailureCount: number, status: string) => interval?.({ state: { fetchFailureCount, data: { status } } });
		// Active and terminal states alike: realtime events drive the refresh.
		expect(at(0, "processing")).toBe(false);
		expect(at(0, "completed")).toBe(false);
		expect(at(2, "processing")).toBe(30_000);
		expect(at(3, "processing")).toBe(false);
	});
});

describe("bulk download action", () => {
	test("sends one server request with the action and selected ids", async () => {
		const { result } = renderHook(() => useDownloadBulkAction(), { wrapper });

		let outcome: Awaited<ReturnType<typeof result.current.mutateAsync>> | undefined;
		await act(async () => {
			outcome = await result.current.mutateAsync({ jobIds: ["job-1", "job-2"], action: "delete" });
		});

		expect(bulkCalls).toEqual([{ action: "delete", ids: ["job-1", "job-2"] }]);
		expect(outcome?.succeeded).toEqual(["job-1"]);
		expect(perItemCalls).toEqual([]);
	});

	test("splits a selection into 50-id requests", async () => {
		const ids = Array.from({ length: 51 }, (_, index) => `job-${index + 1}`);
		bulkResult = () =>
			Promise.resolve({ dryRun: false, summary: { ok: 1, failed: 0, skipped: 0 }, results: [{ id: "job-51", status: "ok" }] });
		const { result } = renderHook(() => useDownloadBulkAction(), { wrapper });

		await act(async () => {
			await result.current.mutateAsync({ jobIds: ids, action: "cancel" });
		});

		expect(bulkCalls.map((call) => call.ids.length)).toEqual([50, 1]);
		expect(bulkCalls[1]).toEqual({ action: "cancel", ids: ["job-51"] });
	});

	test("keeps the per-id failure code returned by the server", async () => {
		bulkResult = () =>
			Promise.resolve({
				dryRun: false,
				summary: { ok: 1, failed: 1, skipped: 0 },
				results: [
					{ id: "job-1", status: "ok" },
					{ id: "job-2", status: "error", code: "permission.denied" },
				],
			});
		const { result } = renderHook(() => useDownloadBulkAction(), { wrapper });

		let outcome: Awaited<ReturnType<typeof result.current.mutateAsync>> | undefined;
		await act(async () => {
			outcome = await result.current.mutateAsync({ jobIds: ["job-1", "job-2"], action: "retry" });
		});

		expect(outcome?.failures).toEqual([{ id: "job-2", code: "permission.denied" }]);
	});

	test("does not fall back to per-item calls when the bulk route is missing", async () => {
		bulkResult = () => Promise.reject(new ReelVaultError(404, "Not Found", {}, "/v1/downloads/bulk", undefined, { method: "POST" }));
		const { result } = renderHook(() => useDownloadBulkAction(), { wrapper });

		let failure: unknown;
		await act(async () => {
			failure = await result.current.mutateAsync({ jobIds: ["job-1", "job-2"], action: "cancel" }).then(
				() => null,
				(error: unknown) => error,
			);
		});

		expect((failure as ReelVaultError).status).toBe(404);
		expect(perItemCalls).toEqual([]);
	});

	test("does not fall back when the server refuses the request for another reason", async () => {
		bulkResult = () => Promise.reject(new ReelVaultError(422, "Unprocessable", {}, "/v1/downloads/bulk"));
		const { result } = renderHook(() => useDownloadBulkAction(), { wrapper });

		let failure: unknown;
		await act(async () => {
			failure = await result.current.mutateAsync({ jobIds: ["job-1"], action: "delete" }).then(
				() => null,
				(error: unknown) => error,
			);
		});

		expect((failure as ReelVaultError).status).toBe(422);
		expect(perItemCalls).toEqual([]);
	});
});

describe("downloads loader options", () => {
	test("the user loader key equals the page's first query key", () => {
		expect(defaultDownloadsListParams).toEqual({ page: 1, limit: 25, sortBy: "createdAt", sortOrder: "desc" });

		// The page's first render adds an empty search as `q: undefined`.
		const loaderKey = hashKey(userDownloadsQueryOptions(defaultDownloadsListParams).queryKey);
		const pageKey = hashKey(userDownloadsQueryOptions({ ...defaultDownloadsListParams, q: undefined }).queryKey);

		expect(pageKey).toBe(loaderKey);
	});

	test("the admin loader key equals the page's first query key", () => {
		// The admin page's first render passes no status filter (`status: undefined`).
		const loaderKey = hashKey(adminDownloadJobsQueryOptions({ page: 1 }).queryKey);
		const pageKey = hashKey(adminDownloadJobsQueryOptions({ page: 1, status: undefined }).queryKey);

		expect(pageKey).toBe(loaderKey);
		expect(adminDownloadJobsQueryOptions({ page: 1 }).queryKey).toEqual(downloadKeys.adminJobs({ page: 1 }));
	});
});

describe("smart download plan", () => {
	test("sends the named plan query with metadataId and count", async () => {
		const { result } = renderHook(() => useSmartDownloadPlan("show-1", 5), { wrapper });

		await waitFor(() => expect(result.current.data).toBeDefined());
		expect(smartPlanCalls).toEqual([{ metadataId: "show-1", count: 5 }]);
	});
});

describe("downloads quota", () => {
	test("reads the quota from the same page request as the downloads list", async () => {
		const { result } = renderHook(
			() => ({
				list: useUserDownloads(defaultDownloadsListParams),
				quota: useUserDownloadQuota(defaultDownloadsListParams),
			}),
			{ wrapper },
		);

		await waitFor(() => expect(result.current.quota.data).toEqual(QUOTA));
		await waitFor(() => expect(result.current.list.data).toHaveLength(1));
		expect(listCalls).toHaveLength(1);
		expect(listCalls[0]).toMatchObject({ page: 1, limit: 25, include: ["display"] });
	});
});

describe("downloads-list-params", () => {
	describe("download list request parameters", () => {
		it("sends page, filters, sort and search to the server", () => {
			expect(
				downloadListQuery({
					page: 3,
					limit: 25,
					status: "completed",
					type: "series",
					sortBy: "title",
					sortOrder: "asc",
					q: "pilot",
				}),
			).toEqual({
				page: 3,
				limit: 25,
				status: "completed",
				type: "series",
				sortBy: "title",
				sortOrder: "asc",
				q: "pilot",
				include: ["display"],
			});
		});

		it("omits the all filters and a blank search", () => {
			expect(downloadListQuery({ page: 1, status: "all", type: "all", q: "   " })).toEqual({ page: 1, include: ["display"] });
		});
	});
});
