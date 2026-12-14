import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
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
const refreshCalls: string[] = [];

overwriteGetLocale(() => "en");

await mockClientResource({
	metadata: {
		refresh: (metadataId: string) => {
			refreshCalls.push(metadataId);

			return Promise.resolve({ success: true, operationId: `op-${metadataId}`, status: "pending" as const });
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
const { refreshImagesForId, useLazyMetadataRefresh } = await import("@/client/hooks/use-lazy-metadata-refresh");

let releaseOperation: (() => void) | null = null;

beforeEach(() => {
	toasts.length = 0;
	refreshCalls.length = 0;
	releaseOperation = null;
	operationImpl = () => Promise.resolve({ status: "completed" });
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
});
