import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The admin catalog actions now live on pages and inline panels. These checks cover the
 * rendered flows (preview, apply confirmation, result), the navigation from their triggers,
 * the payloads they hand to the server, and the absence of an editor dialog.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const navigations: Array<{ to: string; params?: { id: string } }> = [];
let routeParams: Record<string, string> = { id: "meta-1" };
let routeSearch: { type?: "poster" | "backdrop" } = {};

const FOLDER_RADIO = /By folder/;

function mutation(calls: unknown[], data: () => unknown) {
	return {
		mutate: (value: unknown) => calls.push(value),
		mutateAsync: (value: unknown) => {
			calls.push(value);

			return Promise.resolve({});
		},
		get data() {
			return data();
		},
		isPending: false,
	};
}

const mergeCounts = {
	sourcesProcessed: 2,
	sourcesDeleted: 2,
	mediaFilesMoved: 12,
	seasonsTransferred: 3,
	episodesTransferred: 9,
	episodesDeduplicated: 1,
	externalIdsMoved: 4,
	externalIdsSkipped: 0,
	providerLinksMoved: 2,
	providerLinksSkipped: 0,
	collectionsMoved: 1,
	collectionsSkipped: 0,
	providerRatingsMoved: 1,
	providerRatingsSkipped: 0,
	watchlistMoved: 2,
	watchlistSkipped: 0,
	userRatingsMoved: 2,
	userRatingsSkipped: 0,
	progressMoved: 5,
	historyMoved: 6,
};

const splitCounts = {
	groupsFound: 2,
	groupsCreated: 2,
	mediaFilesMoved: 8,
	mediaFilesKept: 4,
	seasonsMoved: 2,
	episodesMoved: 6,
	moviesCreated: 0,
	collectionsCopied: 1,
	providerRatingsCopied: 1,
	watchlistCopied: 0,
	userRatingsCopied: 0,
	progressMoved: 3,
	historyMoved: 4,
	providerIdsCreated: 1,
};

const queryModule = await import("@tanstack/react-query");
let candidates: unknown[] = [];
await mock.module("@tanstack/react-query", () => ({
	...queryModule,
	useQuery: () => ({ data: candidates, isLoading: false, isError: false }),
}));

const mergeCalls: unknown[] = [];
const splitCalls: unknown[] = [];
let mergePreviewData: unknown = null;
let splitPreviewData: unknown = null;

await mock.module("@/client/hooks/use-admin-merge-split", () => {
	return {
		useAdminMergeSplit: () => ({
			mergePreviewMutation: {
				...mutation(mergeCalls, () => mergePreviewData),
				mutate: (value: unknown) => {
					mergeCalls.push(value);
					mergePreviewData = {
						targetTitle: "Example Show",
						sourceIds: (value as { sourceIds: string[] }).sourceIds,
						summary: "2 sources checked",
						counts: mergeCounts,
						conflicts: [],
					};
				},
			},
			mergeMutation: mutation(mergeCalls, () => null),
			splitPreviewMutation: {
				...mutation(splitCalls, () => splitPreviewData),
				mutate: (value: unknown) => {
					splitCalls.push(value);
					splitPreviewData = {
						summary: "2 groups proposed",
						counts: splitCounts,
						groups: [
							{
								key: "lib-1",
								label: "Movies",
								grouping: "library",
								title: "Show (Movies)",
								fileIds: ["f1"],
								providerIds: {},
								keepsOriginal: true,
							},
						],
						conflicts: [],
					};
				},
			},
			splitMutation: mutation(splitCalls, () => null),
		}),
	};
});

const trickplayMock = await import("@/client/hooks/use-admin-trickplay");
await mock.module("@/client/hooks/use-admin-trickplay", () => ({
	...trickplayMock,
	useDeleteTrickplay: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
}));

const metadata = {
	id: "meta-1",
	title: "Example Show",
	type: "tv_show",
	releaseDate: "2020-05-01",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

const artworkOptions = [
	{ providerId: "tmdb", type: "poster", url: "https://img/poster.jpg", providerName: "TMDB", language: "en" },
	{ providerId: "tmdb", type: "backdrop", url: "https://img/backdrop.jpg", providerName: "TMDB", language: null },
];
// Calls to `mutate` (a click) and `mutateAsync` (the Save action) are recorded apart, so a test can
// prove that a click never writes.
const artworkMutateCalls: unknown[] = [];
const artworkSaveCalls: unknown[] = [];
const artworkSaveFailureUrls = new Set<string>();
const savedImages: Array<{ imageType: string; data: { id: string; updatedAt: string } }> = [];

await mock.module("@/client/hooks/use-admin-metadata-editor", () => ({
	useAdminMetadataEditor: () => ({
		metadataQuery: { data: { ...metadata, images: savedImages }, isLoading: false, isError: false },
	}),
	useMetadataArtwork: (_id: string, type: string) => ({
		optionsQuery: { data: artworkOptions.filter((option) => option.type === type), isLoading: false, isError: false },
		selectMutation: {
			mutate: (option: unknown) => artworkMutateCalls.push(option),
			mutateAsync: (option: { url: string }) => {
				artworkSaveCalls.push(option);

				return artworkSaveFailureUrls.has(option.url) ? Promise.reject(new Error("save failed")) : Promise.resolve({ success: true });
			},
			isPending: false,
			isSuccess: false,
			variables: undefined,
		},
		uploadMutation: { mutate: () => undefined, isPending: false },
	}),
}));

await mockRouter({
	useNavigate: () => (options: { to: string; params?: { id: string } }) => {
		navigations.push(options);

		return Promise.resolve();
	},
	useParams: () => routeParams,
	useSearch: () => routeSearch,
});

const SplitPage = (await import("@/pages/admin/metadata/$id/split-page")).default;

// The apply trigger is a lazily loaded confirmation; warm it here (the
// combined file's earlier tests used to do this) so the first render is sync.
const { ConfirmAction } = await import("@/components/confirm-action");
const warmUp = render(
	<ConfirmAction trigger={<button type="button">Warm up</button>} title="Warm up" description="Warm up" onConfirm={() => undefined} />,
);
await warmUp.findByRole("button", { name: "Warm up" });
warmUp.unmount();

beforeEach(() => {
	navigations.length = 0;
	splitCalls.length = 0;
	candidates = [
		{ id: "meta-2", title: "Example Show Duplicate", type: "tv_show", releaseDate: "2020-05-01" },
		{ id: "meta-3", title: "Other", type: "tv_show", releaseDate: null },
	];
	routeParams = { id: "meta-1" };
	routeSearch = {};
	splitPreviewData = null;
});

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

describe("metadata pages", () => {
	test("split sends the chosen mode and prefix, then keeps only the apply confirmation", async () => {
		const view = render(<SplitPage />);

		expect(view.queryByRole("dialog")).toBeNull();
		fireEvent.click(view.getByRole("radio", { name: FOLDER_RADIO }));
		const prefix = view.getByLabelText("Path prefix");
		fireEvent.change(prefix, { target: { value: " /media/shows " } });
		fireEvent.click(view.getByRole("button", { name: "Preview changes" }));
		view.rerender(<SplitPage />);

		await waitFor(() => expect(view.getByText("Proposed groups")).toBeTruthy());
		expect(view.getByText("Show (Movies)")).toBeTruthy();
		expect(splitCalls[0]).toEqual({ mode: "folder", pathPrefix: "/media/shows" });

		fireEvent.click(view.getByRole("button", { name: "Split title" }));
		// The confirmation content is lazy and mounts after the click.
		expect(await view.findByText("Apply this split?")).toBeTruthy();
	});

	test("split hides the preview when the mode or the path prefix changes after previewing", async () => {
		const view = render(<SplitPage />);

		fireEvent.click(view.getByRole("button", { name: "Preview changes" }));
		view.rerender(<SplitPage />);

		await waitFor(() => expect(view.getByText("Proposed groups")).toBeTruthy());

		fireEvent.click(view.getByRole("radio", { name: FOLDER_RADIO }));

		expect(view.queryByText("Proposed groups")).toBeNull();
		expect(view.queryByRole("button", { name: "Split title" })).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Preview changes" }));
		view.rerender(<SplitPage />);

		await waitFor(() => expect(view.getByText("Proposed groups")).toBeTruthy());

		fireEvent.change(view.getByLabelText("Path prefix"), { target: { value: "/media/shows" } });

		expect(view.queryByText("Proposed groups")).toBeNull();
		expect(view.queryByRole("button", { name: "Split title" })).toBeNull();
	});
});
