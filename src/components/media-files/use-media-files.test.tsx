import { afterEach, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The files page asks the server for one filtered page: the request carries the
 * trimmed term as `q`, and the page envelope (items, total, totalPages) drives
 * the list, the count and pagination. The hook never downloads every page.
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
	q?: string;
	include?: string[];
}

const requests: FakeMediaQuery[] = [];

function fakeFile(index: number) {
	return {
		id: `file-${index + 1}`,
		fileName: index === TOTAL - 1 ? "needle-second-page.mkv" : `file-${index + 1}.mkv`,
		edition: null,
		qualityTag: null,
		source: null,
	};
}

const ALL_FILES = Array.from({ length: TOTAL }, (_, index) => fakeFile(index));

await mock.module("@/client/client", () => ({
	reelvault: {
		media: {
			list: (query?: FakeMediaQuery) => {
				const page = query?.page ?? 1;
				const limit = query?.limit ?? LIMIT;
				const q = query?.q?.toLowerCase();
				requests.push({ ...query });
				const matching = q ? ALL_FILES.filter((file) => file.fileName.toLowerCase().includes(q)) : ALL_FILES;
				const start = (page - 1) * limit;
				const data = matching.slice(start, start + limit);
				const totalPages = Math.ceil(matching.length / limit);

				return Promise.resolve({
					page,
					limit,
					total: matching.length,
					totalPages,
					hasMore: page < totalPages,
					data,
				});
			},
		},
	},
}));

const { useMediaFiles } = await import("@/components/media-files/use-media-files");
const { mediaKeys } = await import("@/client/utils/query-keys");

afterEach(() => {
	cleanup();
	requests.length = 0;
});
registerDomSuite(() => mock.restore());

let queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function createWrapper() {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return Wrapper;
}

function Wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe("useMediaFiles", () => {
	test("requests one server page with the title filter and keeps the response total", async () => {
		const { result } = renderHook(() => useMediaFiles({ metadataId: "title-1", enabled: true }), { wrapper: createWrapper() });

		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));
		expect(requests).toEqual([{ limit: LIMIT, page: 1, include: ["streams"], metadataId: "title-1" }]);
		expect(result.current.files.at(-1)?.id).toBe("file-100");
		expect(result.current.total).toBe(TOTAL);
		expect(result.current.totalPages).toBe(2);
		expect(
			queryClient
				.getQueryCache()
				.getAll()
				.map((entry) => entry.queryKey),
		).toContainEqual(mediaKeys.detailsModal({ metadataId: "title-1", episodeId: undefined, q: "", page: 1 }));
	});

	test("pages through the server Page without refetching the other pages", async () => {
		const { result } = renderHook(() => useMediaFiles({ metadataId: "title-1", enabled: true }), { wrapper: createWrapper() });
		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));

		act(() => result.current.setPage(2));

		await waitFor(() => expect(result.current.files.map((file) => file.id)).toContain("file-150"));
		expect(requests).toEqual([
			{ limit: LIMIT, page: 1, include: ["streams"], metadataId: "title-1" },
			{ limit: LIMIT, page: 2, include: ["streams"], metadataId: "title-1" },
		]);
		expect(result.current.files).toHaveLength(TOTAL - LIMIT);
		expect(result.current.page).toBe(2);
		expect(result.current.total).toBe(TOTAL);
		expect(result.current.totalPages).toBe(2);
		expect(
			queryClient
				.getQueryCache()
				.getAll()
				.map((entry) => entry.queryKey),
		).toContainEqual(mediaKeys.detailsModal({ metadataId: "title-1", episodeId: undefined, q: "", page: 2 }));
	});

	test("sends the trimmed term as q after the debounce and resets pagination to the first page", async () => {
		const { result } = renderHook(() => useMediaFiles({ metadataId: "title-1", enabled: true }), { wrapper: createWrapper() });
		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));
		act(() => result.current.setPage(2));
		await waitFor(() => expect(result.current.files.map((file) => file.id)).toContain("file-150"));

		const requestCount = requests.length;
		act(() => result.current.setSearchQuery("  needle-second  "));
		expect(requests).toHaveLength(requestCount);

		await waitFor(() => expect(result.current.files.map((file) => file.id)).toEqual(["file-150"]));
		expect(requests.slice(requestCount)).toEqual([
			{ limit: LIMIT, page: 1, include: ["streams"], metadataId: "title-1", q: "needle-second" },
		]);
		expect(result.current.page).toBe(1);
		expect(result.current.total).toBe(1);
		expect(result.current.totalPages).toBe(1);
		expect(result.current.appliedSearchQuery).toBe("needle-second");
		expect(
			queryClient
				.getQueryCache()
				.getAll()
				.map((entry) => entry.queryKey),
		).toContainEqual(mediaKeys.detailsModal({ metadataId: "title-1", episodeId: undefined, q: "needle-second", page: 1 }));
	});

	test("omits q when the search is whitespace only or cleared", async () => {
		const { result } = renderHook(() => useMediaFiles({ metadataId: "title-1", enabled: true }), { wrapper: createWrapper() });
		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));
		act(() => result.current.setSearchQuery("needle"));
		await waitFor(() => expect(result.current.appliedSearchQuery).toBe("needle"));
		act(() => result.current.setSearchQuery("   "));

		await waitFor(() => expect(result.current.appliedSearchQuery).toBe(""));
		expect(result.current.total).toBe(TOTAL);
		expect(requests.every((request) => request.q !== "")).toBe(true);
		expect(requests.filter((request) => "q" in request)).toEqual([
			{ limit: LIMIT, page: 1, include: ["streams"], metadataId: "title-1", q: "needle" },
		]);
		expect(
			queryClient
				.getQueryCache()
				.getAll()
				.map((entry) => entry.queryKey),
		).toContainEqual(mediaKeys.detailsModal({ metadataId: "title-1", episodeId: undefined, q: "", page: 1 }));
	});

	test("filters an episode list instead of a title list", async () => {
		const { result } = renderHook(() => useMediaFiles({ episodeId: "episode-1", enabled: true }), { wrapper: createWrapper() });

		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));
		expect(requests).toEqual([{ limit: LIMIT, page: 1, include: ["streams"], episodeId: "episode-1" }]);
	});
});
