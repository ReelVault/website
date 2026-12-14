import { afterEach, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The files page count and its search cover every file of a title/episode, so
 * the hook must read past the first page: with 150 files, a name that only
 * exists on page 2 still has to be found.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");

const TOTAL = 150;
const LIMIT = 100;

interface FakeMediaQuery {
	page?: number;
	limit?: number;
	metadataId?: string;
	episodeId?: string;
	include?: string[];
}

const requests: FakeMediaQuery[] = [];

function fakeFile(index: number) {
	return {
		id: `file-${index + 1}`,
		fileName: index === TOTAL - 1 ? "needle-second-page.mkv" : `file-${index + 1}.mkv`,
		filePath: `/library/file-${index + 1}.mkv`,
		edition: null,
		qualityTag: null,
		source: null,
	};
}

await mock.module("@/client/client", () => ({
	reelvault: {
		media: {
			getAll: (query?: FakeMediaQuery) => {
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
					data: Array.from({ length: count }, (_, index) => fakeFile(start + index)),
				});
			},
		},
	},
}));

const { useMediaFiles } = await import("@/components/media-files/use-media-files");

afterEach(() => {
	cleanup();
	requests.length = 0;
});
registerDomSuite(() => mock.restore());

function wrapper({ children }: { children: ReactNode }) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useMediaFiles", () => {
	test("reads every page so the count and the search see files beyond the first 100", async () => {
		const { result } = renderHook(() => useMediaFiles({ metadataId: "title-1", enabled: true }), { wrapper });

		await waitFor(() => expect(result.current.files).toHaveLength(TOTAL));
		expect(result.current.files.at(-1)?.id).toBe("file-150");
		expect(requests.map((request) => request.page)).toEqual([1, 2]);
		expect(requests.map((request) => request.limit)).toEqual([100, 100]);
		for (const request of requests) {
			expect(request.metadataId).toBe("title-1");
			expect(request.include).toEqual(["streams"]);
		}

		act(() => result.current.setSearchQuery("needle-second-page"));

		expect(result.current.filteredFiles.map((file) => file.id)).toEqual(["file-150"]);
	});
});
