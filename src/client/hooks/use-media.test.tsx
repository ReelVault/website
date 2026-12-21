import { afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { mediaFileListFields } from "@/client/utils/fields";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The version lists render as complete (every available file version), so the
 * media hooks must read past the first page: with 120 files they return every
 * row in two `limit: 100` requests, for both the by-title and by-episode reads.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");

const TOTAL = 120;
const LIMIT = 100;

interface FakeMediaQuery {
	page?: number;
	limit?: number;
	metadataId?: string;
	episodeId?: string;
	fields?: string;
}

const requests: FakeMediaQuery[] = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		media: {
			list: (query?: FakeMediaQuery) => {
				const page = query?.page ?? 1;
				requests.push({ ...query });
				const start = (page - 1) * LIMIT;
				const count = Math.max(0, Math.min(LIMIT, TOTAL - start));

				return Promise.resolve({
					page,
					limit: LIMIT,
					total: TOTAL,
					totalPages: Math.ceil(TOTAL / LIMIT),
					hasMore: start + count < TOTAL,
					data: Array.from({ length: count }, (_, index) => ({ id: `file-${start + index + 1}` })),
				});
			},
		},
	},
}));

const { useMediaFilesByEpisode, useMediaFilesByMetadata } = await import("@/client/hooks/use-media");

afterEach(() => {
	cleanup();
	requests.length = 0;
});
registerDomSuite(() => mock.restore());

function wrapper({ children }: { children: ReactNode }) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("media file lists", () => {
	test("files by title read past the limit instead of truncating at 100", async () => {
		const { result } = renderHook(() => useMediaFilesByMetadata("title-1"), { wrapper });

		await waitFor(() => expect(result.current.data).toHaveLength(TOTAL));
		expect(result.current.data?.at(-1)?.id).toBe("file-120");
		expect(requests.map((request) => request.page)).toEqual([1, 2]);
		expect(requests.map((request) => request.limit)).toEqual([100, 100]);
		for (const request of requests) {
			expect(request.metadataId).toBe("title-1");
			expect(request.fields).toBe(mediaFileListFields);
		}
	});

	test("files by episode read past the limit at limit 100 instead of truncating at 50", async () => {
		const { result } = renderHook(() => useMediaFilesByEpisode("episode-1"), { wrapper });

		await waitFor(() => expect(result.current.data).toHaveLength(TOTAL));
		expect(result.current.data?.at(-1)?.id).toBe("file-120");
		expect(requests.map((request) => request.page)).toEqual([1, 2]);
		expect(requests.map((request) => request.limit)).toEqual([100, 100]);
		for (const request of requests) {
			expect(request.episodeId).toBe("episode-1");
			expect(request.fields).toBe(mediaFileListFields);
		}
	});
});
