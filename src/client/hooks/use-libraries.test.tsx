import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The four whole-list library reads must not stop at the first `limit: 100`
 * page: with 150 libraries the hooks return every row, and the request log
 * shows pages 1 and 2 (never a third).
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");

const TOTAL = 150;
const LIMIT = 100;
const requests: Array<{ page: number; include?: string[] }> = [];

interface FakeLibraryQuery {
	page?: number;
	limit?: number;
	include?: string[];
}

function librariesPage(query: FakeLibraryQuery) {
	const page = query.page ?? 1;
	requests.push({ page, include: query.include });
	const start = (page - 1) * LIMIT;
	const count = Math.max(0, Math.min(LIMIT, TOTAL - start));

	return Promise.resolve({
		page,
		limit: LIMIT,
		total: TOTAL,
		totalPages: Math.ceil(TOTAL / LIMIT),
		hasMore: start + count < TOTAL,
		data: Array.from({ length: count }, (_, index) => {
			const id = `lib-${start + index + 1}`;
			const include = query.include ?? [];

			return {
				id,
				name: `Library ${start + index + 1}`,
				type: "movies" as const,
				...(include.includes("paths") ? { paths: [] } : {}),
				...(include.includes("health") ? { health: { libraryId: id } } : {}),
				...(include.includes("scan") ? { scan: { libraryId: id } } : {}),
			};
		}),
	});
}

await mock.module("@/client/client", () => ({
	reelvault: {
		libraries: {
			getAll: (query?: FakeLibraryQuery) => librariesPage(query ?? {}),
		},
	},
}));

const { useAdminLibraries, useLibraryHealth, useLibraryLookup, useLibraryScanProgress } = await import("@/client/hooks/use-libraries");

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

beforeAll(() => {
	requests.length = 0;
});

afterEach(() => {
	cleanup();
	requests.length = 0;
});

registerDomSuite(() => {
	mock.restore();
});

describe("whole-list library reads", () => {
	test("the lookup catalog reads past the first 100 libraries", async () => {
		const { result } = renderHook(() => useLibraryLookup(), { wrapper });

		await waitFor(() => expect(result.current.library("lib-150")).toBeDefined());
		expect(result.current.library("lib-1")?.name).toBe("Library 1");
		expect(requests.map((request) => request.page)).toEqual([1, 2]);
	});

	test("the admin list reads past the first 100 libraries", async () => {
		const { result } = renderHook(() => useAdminLibraries(), { wrapper });

		await waitFor(() => expect(result.current.libraries).toHaveLength(TOTAL));
		expect(result.current.total).toBe(TOTAL);
		expect(result.current.libraries.at(-1)?.id).toBe("lib-150");
		expect(requests.map((request) => request.page)).toEqual([1, 2]);
	});

	test("path health reads past the first 100 libraries", async () => {
		const { result } = renderHook(() => useLibraryHealth(), { wrapper });

		await waitFor(() => expect(result.current.data?.data).toHaveLength(TOTAL));
		expect(result.current.data?.data.at(-1)?.libraryId).toBe("lib-150");
		expect(requests.map((request) => request.page)).toEqual([1, 2]);
	});

	test("scan progress reads past the first 100 libraries", async () => {
		const { result } = renderHook(() => useLibraryScanProgress(), { wrapper });

		await waitFor(() => expect(result.current.data?.data).toHaveLength(TOTAL));
		expect(result.current.data?.data.at(-1)?.libraryId).toBe("lib-150");
		expect(requests.map((request) => request.page)).toEqual([1, 2]);
	});
});
