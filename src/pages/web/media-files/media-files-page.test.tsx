import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The files page keeps its search and page in the route search: changing the
 * search resets the page, a page past the server's last page is clamped back,
 * and the episode label from the route is the visible heading.
 */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

interface NavigateOptions {
	search: (prev: Record<string, unknown>) => Record<string, unknown>;
	replace?: boolean;
}

let currentSearch: Record<string, unknown> = {};
const navigate = mock((_options: NavigateOptions): Promise<void> => Promise.resolve());
let mediaFilesOptions: Record<string, unknown> | undefined;
let hookState: {
	query: {
		data: unknown;
		isPending: boolean;
		isError: boolean;
		isFetching: boolean;
		isPlaceholderData: boolean;
		error: Error | null;
	};
	files: unknown[];
	total: number;
	totalPages: number;
	retry: () => void;
};

const noop = () => null;
const SEARCH_BUTTON_LABEL = "Type search";

function emptyPage(data: unknown, total: number, totalPages: number, isPlaceholderData = false) {
	return {
		query: { data, isPending: false, isError: false, isFetching: false, isPlaceholderData, error: null },
		files: [],
		total,
		totalPages,
		retry: noop,
	};
}

hookState = emptyPage({ data: [], total: 0, totalPages: 0 }, 0, 0);

await mockRouter({
	useNavigate: () => navigate,
	useParams: () => ({ id: "title-1" }),
	useSearch: () => currentSearch,
});

await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useDetailsMetadata: () => ({ data: { title: "Example Show" } }),
}));

await mock.module("@/client/hooks/use-viewer", () => ({
	useViewer: () => ({ hasPermission: () => false }),
}));

await mock.module("@/components/media-files/use-media-files", () => ({
	useMediaFiles: (options: Record<string, unknown>) => {
		mediaFilesOptions = options;

		return hookState;
	},
}));

await mock.module("@/components/media-files/use-media-files-refresh", () => ({
	useMediaFilesRefresh: () => ({
		isRefreshingEpisode: false,
		isRefreshingEpisodeImage: false,
		isRefreshingMetadata: false,
		isRefreshingImages: false,
		onRefreshEpisode: noop,
		onRefreshEpisodeImage: noop,
		onRefreshMetadata: noop,
		onRefreshImages: noop,
	}),
}));

function MediaFilesListStub({
	searchQuery,
	appliedSearchQuery,
	onSearchChange,
}: {
	searchQuery: string;
	appliedSearchQuery: string;
	onSearchChange: (value: string) => void;
}) {
	return (
		<div>
			<input aria-label="Files search" value={searchQuery} readOnly />
			<button type="button" onClick={() => onSearchChange("needle")}>
				{SEARCH_BUTTON_LABEL}
			</button>
			<span data-testid="applied-search">{appliedSearchQuery}</span>
		</div>
	);
}

await mock.module("@/components/media-files/media-files-list", () => ({
	MediaFilesList: MediaFilesListStub,
}));

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { default: MediaFilesPage } = await import("@/pages/web/media-files/media-files-page");

afterEach(() => {
	cleanup();
	currentSearch = {};
	navigate.mockClear();
	mediaFilesOptions = undefined;
	hookState = emptyPage({ data: [], total: 0, totalPages: 0 }, 0, 0);
});
afterAll(() => mock.restore());
registerDomSuite();

describe("media files page", () => {
	test("shows the episode label as the page heading and scopes the request to the episode", async () => {
		currentSearch = { episode: "ep-1", label: "1. Pilot" };

		const view = render(<MediaFilesPage />);

		expect(view.getByRole("heading", { name: "1. Pilot" })).toBeTruthy();
		await waitFor(() => expect(document.title).toBe("1. Pilot · ReelVault"));
		expect(mediaFilesOptions).toMatchObject({ metadataId: "title-1", episodeId: "ep-1", q: "", page: 1 });
	});

	test("clamps a page past the server's last page back into range", async () => {
		currentSearch = { page: 2 };
		hookState = emptyPage({ data: [], total: 100, totalPages: 1 }, 100, 1);

		render(<MediaFilesPage />);

		await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
		const options = navigate.mock.calls[0]?.[0];
		expect(options?.search({ episode: "ep-1", page: 2 })).toEqual({ episode: "ep-1", page: undefined });
		expect(options?.replace).toBe(true);
	});

	test("clamps to the last page when several pages remain", async () => {
		currentSearch = { page: 4 };
		hookState = emptyPage({ data: [], total: 250, totalPages: 2 }, 250, 2);

		render(<MediaFilesPage />);

		await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
		const options = navigate.mock.calls[0]?.[0];
		expect(options?.search({ page: 4 })).toEqual({ page: 2 });
		expect(options?.replace).toBe(true);
	});

	test("does not clamp while the shown data is a placeholder from the previous page", () => {
		currentSearch = { page: 2 };
		hookState = emptyPage({ data: [], total: 100, totalPages: 1 }, 100, 1, true);

		render(<MediaFilesPage />);

		expect(navigate).not.toHaveBeenCalled();
	});

	test("typing a search resets the page in the route search", async () => {
		currentSearch = { episode: "ep-1", q: "old", page: 2 };
		hookState = emptyPage({ data: [], total: 50, totalPages: 2 }, 50, 2);

		const view = render(<MediaFilesPage />);
		fireEvent.click(view.getByRole("button", { name: SEARCH_BUTTON_LABEL }));
		await waitFor(() => expect(view.getByRole("textbox", { name: "Files search" }).getAttribute("value")).toBe("needle"));

		await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
		const options = navigate.mock.calls[0]?.[0];
		expect(options?.search({ episode: "ep-1", q: "old", page: 2 })).toEqual({ episode: "ep-1", q: "needle", page: undefined });
		expect(options?.replace).toBe(true);
	});
});
