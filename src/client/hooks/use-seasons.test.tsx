import { afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { seasonFields } from "@/client/utils/fields";
import { seasonKeys } from "@/client/utils/query-keys";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The season picker and the player treat the season list as complete, so the
 * hook must read past the server's default page: with 150 seasons it returns
 * every row in two `limit: 100` requests instead of truncating at page one.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");

const TOTAL = 150;
const LIMIT = 100;

interface FakeSeasonQuery {
	page?: number;
	limit?: number;
	metadataId?: string;
	fields?: string;
	include?: string[];
}

const requests: FakeSeasonQuery[] = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		seasons: {
			list: (query?: FakeSeasonQuery) => {
				const page = query?.page ?? 1;
				const limit = query?.limit ?? LIMIT;
				requests.push({ ...query });
				const start = (page - 1) * limit;
				const count = Math.max(0, Math.min(limit, TOTAL - start));

				return Promise.resolve({
					page,
					limit,
					total: TOTAL,
					totalPages: Math.ceil(TOTAL / limit),
					data: Array.from({ length: count }, (_, index) => ({ id: `season-${start + index + 1}` })),
				});
			},
		},
	},
}));

const { useSeasons } = await import("@/client/hooks/use-seasons");

afterEach(() => {
	cleanup();
	requests.length = 0;
});
registerDomSuite(() => mock.restore());

function wrapper({ children }: { children: ReactNode }) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("season lists", () => {
	test("seasons by title read past the first page instead of truncating at the default limit", async () => {
		const { result } = renderHook(() => useSeasons("title-1"), { wrapper });

		await waitFor(() => expect(result.current.data?.data).toHaveLength(TOTAL));
		expect(result.current.data?.data.at(-1)?.id).toBe("season-150");
		expect(requests.map((request) => request.page)).toEqual([1, 2]);
		expect(requests.map((request) => request.limit)).toEqual([100, 100]);
		for (const request of requests) {
			expect(request.metadataId).toBe("title-1");
			expect(request.fields).toBe(seasonFields);
			expect(request.include).toBeUndefined();
		}
	});

	test("the progress variant asks for include=progress on every page and without it the plain read is unchanged", async () => {
		const { result } = renderHook(() => useSeasons("title-1", { includeProgress: true }), { wrapper });

		await waitFor(() => expect(result.current.data?.data).toHaveLength(TOTAL));
		expect(requests.map((request) => request.page)).toEqual([1, 2]);
		for (const request of requests) {
			expect(request.metadataId).toBe("title-1");
			expect(request.fields).toBe(seasonFields);
			expect(request.include).toEqual(["progress"]);
		}
	});

	// A playback-progress change invalidates the season progress prefix; the mounted
	// details read must refetch (its watched counts changed) instead of serving the
	// cached counts until staleTime expires.
	test("invalidating the season progress prefix refetches a mounted progress read", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		function progressWrapper({ children }: { children: ReactNode }) {
			return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
		}

		const { result } = renderHook(() => useSeasons("title-1", { includeProgress: true }), { wrapper: progressWrapper });
		await waitFor(() => expect(result.current.data?.data).toHaveLength(TOTAL));
		const readsBefore = requests.length;

		await act(async () => {
			await client.invalidateQueries({ queryKey: seasonKeys.progressAll() });
		});

		await waitFor(() => expect(requests.length).toBe(readsBefore * 2));
		expect(result.current.data?.data).toHaveLength(TOTAL);
	});
});
