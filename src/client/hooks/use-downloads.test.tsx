import { afterEach, beforeAll, beforeEach, describe, expect, it, mock, test } from "bun:test";
import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/** Bulk actions use one bounded server request; only a missing route falls back to per-item calls. */

beforeAll(() => ensureDom());

const bulkCalls: Array<{ action: string; jobIds: string[] }> = [];
let bulkResult: () => Promise<{ results: Array<{ id: string; ok: boolean; code?: string }> }> = () =>
	Promise.resolve({ results: [{ id: "job-1", ok: true }] });
const perItemCalls: string[] = [];

await mockClientResource({
	downloads: {
		bulk: (body: { action: string; jobIds: string[] }) => {
			bulkCalls.push({ action: body.action, jobIds: body.jobIds });

			return bulkResult();
		},
		remove: (jobId: string) => {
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

const { downloadListQuery, useDownloadBulkAction } = await import("@/client/hooks/use-downloads");

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
	bulkCalls.length = 0;
	perItemCalls.length = 0;
	bulkResult = () => Promise.resolve({ results: [{ id: "job-1", ok: true }] });
});
afterEach(() => {
	queryClient.clear();
	cleanup();
});
registerDomSuite(() => {
	mock.restore();
});

describe("bulk download action", () => {
	test("sends one server request with the action and selected ids", async () => {
		const { result } = renderHook(() => useDownloadBulkAction(), { wrapper });

		let outcome: Awaited<ReturnType<typeof result.current.mutateAsync>> | undefined;
		await act(async () => {
			outcome = await result.current.mutateAsync({ jobIds: ["job-1", "job-2"], action: "delete" });
		});

		expect(bulkCalls).toEqual([{ action: "delete", jobIds: ["job-1", "job-2"] }]);
		expect(outcome?.succeeded).toEqual(["job-1"]);
		expect(perItemCalls).toEqual([]);
	});

	test("splits a selection into 50-id requests", async () => {
		const ids = Array.from({ length: 51 }, (_, index) => `job-${index + 1}`);
		bulkResult = () => Promise.resolve({ results: [{ id: "job-51", ok: true }] });
		const { result } = renderHook(() => useDownloadBulkAction(), { wrapper });

		await act(async () => {
			await result.current.mutateAsync({ jobIds: ids, action: "cancel" });
		});

		expect(bulkCalls.map((call) => call.jobIds.length)).toEqual([50, 1]);
		expect(bulkCalls[1]).toEqual({ action: "cancel", jobIds: ["job-51"] });
	});

	test("keeps the per-id failure code returned by the server", async () => {
		bulkResult = () =>
			Promise.resolve({
				results: [
					{ id: "job-1", ok: true },
					{ id: "job-2", ok: false, code: "permission.denied" },
				],
			});
		const { result } = renderHook(() => useDownloadBulkAction(), { wrapper });

		let outcome: Awaited<ReturnType<typeof result.current.mutateAsync>> | undefined;
		await act(async () => {
			outcome = await result.current.mutateAsync({ jobIds: ["job-1", "job-2"], action: "retry" });
		});

		expect(outcome?.failures).toEqual([{ id: "job-2", code: "permission.denied" }]);
	});

	test("falls back to bounded per-item calls only when the route is missing", async () => {
		bulkResult = () => Promise.reject(new ReelVaultError(404, "Not Found", {}, "/v1/downloads/bulk", undefined, { method: "POST" }));
		const { result } = renderHook(() => useDownloadBulkAction(), { wrapper });

		await act(async () => {
			await result.current.mutateAsync({ jobIds: ["job-1", "job-2"], action: "cancel" });
		});

		expect(perItemCalls).toEqual(["cancel:job-1", "cancel:job-2"]);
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
