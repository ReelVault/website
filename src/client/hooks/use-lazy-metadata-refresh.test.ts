import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { metadataKeys } from "@/client/utils/query-keys";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The fire-and-forget artwork refresh (cards, details header): the queued
 * job is announced at once, repeat clicks join the running refresh instead
 * of queueing duplicates, completion only revalidates (no late success
 * claim), and leaving the view cancels the background wait silently.
 */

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

let operationImpl: (operationId: string) => Promise<unknown> = () => Promise.resolve({ status: "completed" });
let metadataRefreshImpl: (metadataId: string) => Promise<void> = () => Promise.resolve();
const refreshCalls: string[] = [];
const metadataRefreshCalls: string[] = [];
const metadataRefreshScopes: string[] = [];

overwriteGetLocale(() => "en");

await mockClientResource({
	metadata: {
		refresh: (metadataId: string, body: { scope: string }) => {
			if (body.scope === "images") {
				refreshCalls.push(metadataId);

				return Promise.resolve({ success: true, operationId: `op-${metadataId}`, status: "pending" as const });
			}

			metadataRefreshCalls.push(metadataId);
			metadataRefreshScopes.push(body.scope);

			return metadataRefreshImpl(metadataId).then(() => ({
				success: true,
				operationId: `op-${metadataId}`,
				status: "pending" as const,
			}));
		},
	},
	admin: {
		workers: {
			getOperation: (operationId: string) => operationImpl(operationId),
		},
	},
});

beforeAll(() => ensureDom());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const { act, renderHook, waitFor } = await import("@testing-library/react");
const { refreshImagesForId, refreshMetadataForId, useLazyMetadataRefresh } = await import("@/client/hooks/use-lazy-metadata-refresh");

let releaseOperation: (() => void) | null = null;

beforeEach(() => {
	toasts.length = 0;
	refreshCalls.length = 0;
	metadataRefreshCalls.length = 0;
	metadataRefreshScopes.length = 0;
	releaseOperation = null;
	operationImpl = () => Promise.resolve({ status: "completed" });
	metadataRefreshImpl = () => Promise.resolve();
});

function gatedOperation(): void {
	operationImpl = () =>
		new Promise((resolve) => {
			releaseOperation = () => resolve({ status: "completed" });
		});
}

describe("refreshImagesForId", () => {
	test("two clicks while one refresh runs queue a single operation and announce it once, with no completion claim", async () => {
		gatedOperation();
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		const first = refreshImagesForId(queryClient, "title-dedupe");
		const second = refreshImagesForId(queryClient, "title-dedupe");

		expect(second).toBe(first);
		await waitFor(() => expect(refreshCalls).toEqual(["title-dedupe"]));
		await waitFor(() => expect(toasts).toEqual([{ level: "success", message: "Artwork refresh scheduled." }]));

		await act(async () => {
			releaseOperation?.();
			await Promise.all([first, second]);
		});

		expect(refreshCalls).toHaveLength(1);
		expect(toasts).toEqual([{ level: "success", message: "Artwork refresh scheduled." }]);
	});

	test("a cancelled background wait reports no failure", async () => {
		let cancelled = false;
		operationImpl = () => {
			cancelled = true;

			return Promise.resolve({ status: "running" });
		};
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		await refreshImagesForId(queryClient, "title-cancelled", { pollMs: 2_000, isCancelled: () => cancelled });

		expect(toasts.some((entry) => entry.level === "error")).toBe(false);
	});

	test("a failed operation still reports its failure after the queued announcement", async () => {
		operationImpl = () => Promise.resolve({ status: "failed" });
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		await refreshImagesForId(queryClient, "title-failed");

		expect(toasts).toEqual([
			{ level: "success", message: "Artwork refresh scheduled." },
			{ level: "error", message: "Could not download artwork." },
		]);
	});

	test("cancelling one joined caller lets the refresh finish for a caller still mounted", async () => {
		let firstCancelled = false;
		const secondCancelled = false;
		let polls = 0;
		let completes = false;
		operationImpl = () => {
			polls += 1;

			return Promise.resolve({ status: completes ? "completed" : "running" });
		};
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const key = metadataKeys.byId("title-joined");
		queryClient.setQueryData(key, { id: "title-joined" });

		const first = refreshImagesForId(queryClient, "title-joined", { pollMs: 5, isCancelled: () => firstCancelled });
		const second = refreshImagesForId(queryClient, "title-joined", { pollMs: 5, isCancelled: () => secondCancelled });
		expect(second).toBe(first);

		await waitFor(() => expect(polls).toBeGreaterThanOrEqual(1));
		firstCancelled = true;
		await waitFor(() => expect(polls).toBeGreaterThanOrEqual(2));
		completes = true;
		await Promise.all([first, second]);

		expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
		expect(toasts.some((entry) => entry.level === "error")).toBe(false);
	});
});

describe("refreshMetadataForId", () => {
	test("two metadata refreshes while one runs send a single request and announce it once", async () => {
		let release!: () => void;
		metadataRefreshImpl = () =>
			new Promise<void>((resolve) => {
				release = resolve;
			});
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		const first = refreshMetadataForId(queryClient, "title-meta-dedupe");
		const second = refreshMetadataForId(queryClient, "title-meta-dedupe");

		expect(second).toBe(first);
		await waitFor(() => expect(metadataRefreshCalls).toEqual(["title-meta-dedupe"]));
		await act(async () => {
			release();
			await Promise.all([first, second]);
		});

		expect(metadataRefreshCalls).toHaveLength(1);
		expect(metadataRefreshScopes).toEqual(["all"]);
		expect(toasts).toEqual([{ level: "success", message: "Metadata refresh scheduled." }]);
	});

	test("a cancelled metadata refresh reports no request failure", async () => {
		let cancelled = false;
		metadataRefreshImpl = () => {
			cancelled = true;

			return Promise.reject(new Error("offline"));
		};
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		await refreshMetadataForId(queryClient, "title-meta-cancelled", { isCancelled: () => cancelled });

		expect(toasts).toEqual([]);
	});

	test("leaving the view silences a metadata refresh in flight", async () => {
		let release!: () => void;
		metadataRefreshImpl = () =>
			new Promise<void>((resolve) => {
				release = resolve;
			});
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		function wrapper({ children }: { children: ReactNode }) {
			return createElement(QueryClientProvider, { client: queryClient }, children);
		}

		const { result, unmount } = renderHook(() => useLazyMetadataRefresh("title-meta-cancel"), { wrapper });
		act(() => {
			result.current.refreshMetadata();
		});
		expect(result.current.isRefreshingMetadata).toBe(true);
		await waitFor(() => expect(metadataRefreshCalls).toEqual(["title-meta-cancel"]));

		unmount();
		await act(async () => {
			release();
			await new Promise((resolve) => {
				setTimeout(resolve, 0);
			});
		});

		expect(toasts).toEqual([]);
	});
});

describe("useLazyMetadataRefresh", () => {
	test("exposes pending artwork state until the running refresh settles, and repeat clicks queue nothing new", async () => {
		gatedOperation();
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		function wrapper({ children }: { children: ReactNode }) {
			return createElement(QueryClientProvider, { client: queryClient }, children);
		}

		const { result, unmount } = renderHook(() => useLazyMetadataRefresh("title-hook"), { wrapper });
		expect(result.current.isRefreshingImages).toBe(false);

		act(() => {
			result.current.refreshImages();
			result.current.refreshImages();
		});
		expect(result.current.isRefreshingImages).toBe(true);

		await waitFor(() => expect(refreshCalls).toEqual(["title-hook"]));

		act(() => {
			releaseOperation?.();
		});
		await waitFor(() => expect(result.current.isRefreshingImages).toBe(false));
		expect(refreshCalls).toHaveLength(1);

		unmount();
	});

	test("exposes pending metadata state until the running refresh settles, and repeat clicks queue nothing new", async () => {
		let release!: () => void;
		metadataRefreshImpl = () =>
			new Promise<void>((resolve) => {
				release = resolve;
			});
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		function wrapper({ children }: { children: ReactNode }) {
			return createElement(QueryClientProvider, { client: queryClient }, children);
		}

		const { result, unmount } = renderHook(() => useLazyMetadataRefresh("title-meta-hook"), { wrapper });
		expect(result.current.isRefreshingMetadata).toBe(false);

		act(() => {
			result.current.refreshMetadata();
			result.current.refreshMetadata();
		});
		expect(result.current.isRefreshingMetadata).toBe(true);

		await waitFor(() => expect(metadataRefreshCalls).toEqual(["title-meta-hook"]));

		await act(async () => {
			release();
			await Promise.resolve();
		});
		await waitFor(() => expect(result.current.isRefreshingMetadata).toBe(false));
		expect(metadataRefreshCalls).toHaveLength(1);

		unmount();
	});
});
