import { afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The files page asks the server for one filtered page: the request carries the
 * settled URL term as `q`, the URL page number and the page envelope drives
 * the list, the count and pagination. The hook never downloads every page and
 * never shows another title's page while the next one loads.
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

interface FakeFile {
	id: string;
	fileName: string;
	edition: null;
	qualityTag: null;
	source: null;
}

const requests: FakeMediaQuery[] = [];
let holdMetadataId: string | null = null;
let releaseHeld: (() => void) | null = null;

function fakeFile(index: number): FakeFile {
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
				const response = {
					page,
					limit,
					total: matching.length,
					totalPages,
					hasMore: page < totalPages,
					data,
				};

				if (holdMetadataId !== null && query?.metadataId === holdMetadataId) {
					return new Promise((resolve) => {
						releaseHeld = () => resolve(response);
					});
				}

				return Promise.resolve(response);
			},
		},
	},
}));

const { useMediaFiles } = await import("@/components/media-files/use-media-files");
const { mediaKeys } = await import("@/client/utils/query-keys");

afterEach(() => {
	cleanup();
	requests.length = 0;
	holdMetadataId = null;
	releaseHeld = null;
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

function requestedKeys() {
	return queryClient
		.getQueryCache()
		.getAll()
		.map((entry) => entry.queryKey);
}

describe("useMediaFiles", () => {
	test("requests one server page with the title filter and keeps the response total", async () => {
		const { result } = renderHook(() => useMediaFiles({ metadataId: "title-1", enabled: true }), { wrapper: createWrapper() });

		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));
		expect(requests).toEqual([{ limit: LIMIT, page: 1, include: ["streams"], metadataId: "title-1" }]);
		expect(result.current.files.at(-1)?.id).toBe("file-100");
		expect(result.current.total).toBe(TOTAL);
		expect(result.current.totalPages).toBe(2);
		expect(requestedKeys()).toContainEqual(mediaKeys.listPage({ metadataId: "title-1", episodeId: undefined, q: "", page: 1 }));
	});

	test("pages through the server Page when the route page changes without refetching the other pages", async () => {
		const { result, rerender } = renderHook(
			(props: { page?: number }) => useMediaFiles({ metadataId: "title-1", page: props.page, enabled: true }),
			{ initialProps: { page: 1 }, wrapper: createWrapper() },
		);
		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));

		rerender({ page: 2 });

		await waitFor(() => expect(result.current.files.map((file) => file.id)).toContain("file-150"));
		expect(requests).toEqual([
			{ limit: LIMIT, page: 1, include: ["streams"], metadataId: "title-1" },
			{ limit: LIMIT, page: 2, include: ["streams"], metadataId: "title-1" },
		]);
		expect(result.current.files).toHaveLength(TOTAL - LIMIT);
		expect(result.current.total).toBe(TOTAL);
		expect(result.current.totalPages).toBe(2);
		expect(requestedKeys()).toContainEqual(mediaKeys.listPage({ metadataId: "title-1", episodeId: undefined, q: "", page: 2 }));
	});

	test("sends the trimmed URL term as q on the first page", async () => {
		const { result } = renderHook(() => useMediaFiles({ metadataId: "title-1", q: "  needle-second  ", enabled: true }), {
			wrapper: createWrapper(),
		});

		await waitFor(() => expect(result.current.files.map((file) => file.id)).toEqual(["file-150"]));
		expect(requests).toEqual([{ limit: LIMIT, page: 1, include: ["streams"], metadataId: "title-1", q: "needle-second" }]);
		expect(result.current.total).toBe(1);
		expect(result.current.totalPages).toBe(1);
		expect(requestedKeys()).toContainEqual(
			mediaKeys.listPage({ metadataId: "title-1", episodeId: undefined, q: "needle-second", page: 1 }),
		);
	});

	test("omits q when the search is whitespace only", async () => {
		const { result } = renderHook(() => useMediaFiles({ metadataId: "title-1", q: "   ", enabled: true }), {
			wrapper: createWrapper(),
		});

		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));
		expect(requests).toEqual([{ limit: LIMIT, page: 1, include: ["streams"], metadataId: "title-1" }]);
		expect(result.current.total).toBe(TOTAL);
		expect(requestedKeys()).toContainEqual(mediaKeys.listPage({ metadataId: "title-1", episodeId: undefined, q: "", page: 1 }));
	});

	test("filters an episode list instead of a title list", async () => {
		const { result } = renderHook(() => useMediaFiles({ episodeId: "episode-1", enabled: true }), { wrapper: createWrapper() });

		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));
		expect(requests).toEqual([{ limit: LIMIT, page: 1, include: ["streams"], episodeId: "episode-1" }]);
	});

	test("does not show another title's page while the next title loads", async () => {
		const { result, rerender } = renderHook(
			(props: { metadataId: string }) => useMediaFiles({ metadataId: props.metadataId, enabled: true }),
			{ initialProps: { metadataId: "title-1" }, wrapper: createWrapper() },
		);
		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));

		holdMetadataId = "title-2";
		act(() => rerender({ metadataId: "title-2" }));

		expect(result.current.files).toEqual([]);
		expect(result.current.query.isPlaceholderData).toBe(false);
		expect(result.current.total).toBe(0);

		holdMetadataId = null;
		act(() => releaseHeld?.());
		await waitFor(() => expect(result.current.files).toHaveLength(LIMIT));
		expect(requests.at(-1)).toEqual({ limit: LIMIT, page: 1, include: ["streams"], metadataId: "title-2" });
	});
});
