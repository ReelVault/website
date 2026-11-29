import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * The admin catalog actions now live on pages and inline panels. These checks cover the
 * rendered flows (preview, apply confirmation, result), the navigation from their triggers,
 * the payloads they hand to the server, and the absence of an editor dialog.
 */

ensureDom();
overwriteGetLocale(() => "en");

const SRC = join(import.meta.dir, "..", "..", "src");
const ROOT = join(import.meta.dir, "..", "..");
const read = (file: string) => readFileSync(join(SRC, file), "utf8");
const readRoot = (file: string) => readFileSync(join(ROOT, file), "utf8");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const navigations: Array<{ to: string; params?: { id: string } }> = [];
let routeParams: Record<string, string> = { id: "meta-1" };

function MockLink({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
	return (
		<a href={to} className={className}>
			{children}
		</a>
	);
}

let identifyApplied = 0;
function MockIdentifyPanel({ initialTitle, onApplied }: { initialTitle: string; onApplied: () => void }) {
	return (
		<div>
			<span>{`Identify: ${initialTitle}`}</span>
			<button
				type="button"
				onClick={() => {
					identifyApplied += 1;
					onApplied();
				}}
			>
				Apply match
			</button>
		</div>
	);
}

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

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({
	...router,
	Link: MockLink,
	useNavigate: () => (options: { to: string; params?: { id: string } }) => {
		navigations.push(options);

		return Promise.resolve();
	},
	useParams: () => routeParams,
}));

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

const metadata = {
	id: "meta-1",
	title: "Example Show",
	type: "tv_show",
	releaseDate: "2020-05-01",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

let artworkSelected = 0;
const artworkOptions = [
	{ providerId: "tmdb", type: "poster", url: "https://img/poster.jpg", providerName: "TMDB", language: "en" },
	{ providerId: "tmdb", type: "backdrop", url: "https://img/backdrop.jpg", providerName: "TMDB", language: null },
];

await mock.module("@/client/hooks/use-admin-metadata-editor", () => ({
	useAdminMetadataEditor: () => ({
		metadataQuery: { data: metadata, isLoading: false, isError: false },
	}),
	useMetadataArtwork: (_id: string, type: string, _open: boolean, onSelected: () => void) => ({
		optionsQuery: { data: artworkOptions.filter((option) => option.type === type), isLoading: false, isError: false },
		selectMutation: {
			mutate: () => {
				artworkSelected += 1;
				onSelected();
			},
			isPending: false,
			isSuccess: false,
			variables: undefined,
		},
		uploadMutation: { mutate: () => undefined, isPending: false },
	}),
}));

const adminMediaHookModule = await import("@/client/hooks/use-admin-media");
const scanCalls: unknown[] = [];
let scanResult: unknown = null;
let isScanning = false;
await mock.module("@/client/hooks/use-admin-media", () => ({
	...adminMediaHookModule,
	useAdminMediaFile: () => ({
		data: {
			id: "file-1",
			fileName: "Show S01E01.mkv",
			metadataId: "meta-1",
			library: { type: "tv_shows" },
		},
		isLoading: false,
		isError: false,
	}),
	useAdminScanMediaFile: () => ({
		scanMediaFile: (value: unknown) => {
			scanCalls.push(value);

			return Promise.resolve();
		},
		isScanning,
		scanResult,
		resetScan: () => undefined,
	}),
}));

const trickplayMock = await import("@/client/hooks/use-admin-trickplay");
await mock.module("@/client/hooks/use-admin-trickplay", () => ({
	...trickplayMock,
	useDeleteTrickplay: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
}));

await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useMetadata: () => ({ data: { title: metadata.title, releaseDate: metadata.releaseDate }, isLoading: false, isError: false }),
}));

await mock.module("@/components/identify/identify-panel", () => ({
	IdentifyPanel: MockIdentifyPanel,
}));

const matchCalls: unknown[] = [];
const importCalls: unknown[] = [];
let matchPreviewData: unknown = null;
let importResult: unknown = null;
await mock.module("@/client/hooks/use-admin-curation", () => ({
	useCurationMatch: () => ({
		previewMutation: {
			mutate: (value: unknown) => {
				matchCalls.push(value);
				matchPreviewData = {
					results: [
						{ id: "/media/Show S01E01.mkv", ok: true, mediaFileId: null },
						{ id: "/media/Show S01E02.mkv", ok: true, mediaFileId: null },
					],
				};
			},
			isPending: false,
			data: matchPreviewData,
		},
		applyMutation: {
			mutateAsync: (value: unknown) => {
				matchCalls.push(value);

				return Promise.resolve({});
			},
			isPending: false,
		},
	}),
	useCurationImport: () => ({
		importMutation: {
			mutate: (value: unknown) => {
				importCalls.push(value);
				importResult = { metadataId: "meta-2", mediaFileId: "file-2", created: true };
			},
			isPending: false,
			data: importResult,
		},
	}),
}));

const MergePage = (await import("@/pages/admin/metadata/$id/merge-page")).default;
const SplitPage = (await import("@/pages/admin/metadata/$id/split-page")).default;
const ArtworkPage = (await import("@/pages/admin/metadata/$id/artwork-page")).default;
const ScanPage = (await import("@/pages/admin/media/$id/scan-page")).default;
const ReidentifyPage = (await import("@/pages/admin/media/$id/reidentify-page")).default;
const { MediaFileHeader } = await import("@/pages/admin/media/$id/_components/media-file-header");
const { CurationMatchPanel } = await import("@/pages/admin/curation/components/curation-match-panel");
const { CurationImportPanel } = await import("@/pages/admin/curation/components/curation-import-panel");

const finding = {
	libraryId: "lib-1",
	filePath: "/media/Show S01E01.mkv",
	fileName: "Show S01E01.mkv",
	reason: "no_metadata_match" as const,
	status: "active" as const,
	blocked: false,
};

beforeEach(() => {
	navigations.length = 0;
	mergeCalls.length = 0;
	splitCalls.length = 0;
	scanCalls.length = 0;
	matchCalls.length = 0;
	importCalls.length = 0;
	candidates = [
		{ id: "meta-2", title: "Example Show Duplicate", type: "tv_show", releaseDate: "2020-05-01" },
		{ id: "meta-3", title: "Other", type: "tv_show", releaseDate: null },
	];
	routeParams = { id: "meta-1" };
	mergePreviewData = null;
	splitPreviewData = null;
	matchPreviewData = null;
	importResult = null;
	scanResult = null;
	isScanning = false;
	artworkSelected = 0;
	identifyApplied = 0;
});

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("routes and messages", () => {
	test("each converted action is a flat child route of its detail page", () => {
		const routes: Array<[string, string]> = [
			["routes/admin/metadata/$id_.merge.tsx", "/admin/metadata/$id_/merge"],
			["routes/admin/metadata/$id_.split.tsx", "/admin/metadata/$id_/split"],
			["routes/admin/metadata/$id_.artwork.tsx", "/admin/metadata/$id_/artwork"],
			["routes/admin/media/$id_.scan.tsx", "/admin/media/$id_/scan"],
			["routes/admin/media/$id_.reidentify.tsx", "/admin/media/$id_/reidentify"],
		];

		for (const [file, path] of routes) {
			expect(read(file)).toContain(`createFileRoute("${path}")`);
		}
	});

	test("no large editor imports a dialog component", () => {
		const editors = [
			"pages/admin/metadata/$id/merge-page.tsx",
			"pages/admin/metadata/$id/split-page.tsx",
			"pages/admin/metadata/$id/artwork-page.tsx",
			"pages/admin/media/$id/scan-page.tsx",
			"pages/admin/media/$id/reidentify-page.tsx",
			"pages/admin/curation/components/curation-match-panel.tsx",
			"pages/admin/curation/components/curation-import-panel.tsx",
		];

		for (const file of editors) {
			expect(read(file)).not.toContain("@/components/ui/dialog");
			expect(read(file)).not.toContain('role="dialog"');
		}
	});

	test("new page copy is present in both locales", async () => {
		const en = JSON.parse(readRoot("messages/en.json")) as Record<string, string>;
		const pl = JSON.parse(readRoot("messages/pl.json")) as Record<string, string>;
		const keys = [
			"admin_metadata_merge_page_title",
			"admin_metadata_merge_page_description",
			"admin_metadata_artwork_page_title",
			"admin_media_reidentify_page_description",
		];

		for (const key of keys) {
			expect(en[key] ?? "").not.toBe("");
			expect(pl[key] ?? "").not.toBe("");
			expect(pl[key]).not.toBe(en[key]);
		}

		const { m } = await import("@/paraglide/messages");
		overwriteGetLocale(() => "pl");
		expect(m.admin_metadata_merge_page_title() === (pl.admin_metadata_merge_page_title ?? "")).toBe(true);
		overwriteGetLocale(() => "en");
		expect(m.admin_metadata_merge_page_title() === (en.admin_metadata_merge_page_title ?? "")).toBe(true);
	});
});

describe("metadata pages", () => {
	test("merge renders candidates, previews counts and confirms the write on the page", async () => {
		const view = render(<MergePage />);

		expect(view.queryByRole("dialog")).toBeNull();
		expect(view.getByText("Merge duplicate titles")).toBeTruthy();
		fireEvent.click(view.getByText("Example Show Duplicate"));
		fireEvent.click(view.getByRole("button", { name: "Preview changes" }));
		view.rerender(<MergePage />);

		await waitFor(() => expect(view.getByText("1 titles checked")).toBeTruthy());
		expect(view.getByText("Files moved").nextElementSibling?.textContent).toBe("12");

		fireEvent.click(view.getByRole("button", { name: "Merge titles" }));
		expect(view.getByText("Merge 1 titles into this one?")).toBeTruthy();
		fireEvent.click(view.getAllByRole("button", { name: "Merge titles" }).at(-1) as Element);

		await waitFor(() => expect(mergeCalls.some((call) => JSON.stringify(call) === '{"sourceIds":["meta-2"]}')).toBe(true));
		expect(navigations.at(-1)).toEqual({ to: "/admin/metadata/$id", params: { id: "meta-1" } });
	});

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
		expect(view.getByText("Apply this split?")).toBeTruthy();
	});

	test("artwork shows both provider galleries and returns to the title after selection", () => {
		const view = render(<ArtworkPage />);

		expect(view.queryByRole("dialog")).toBeNull();
		expect(view.getByText("Title artwork")).toBeTruthy();
		expect(view.getByTitle("Choose from TMDB · en")).toBeTruthy();
		expect(view.getByTitle("Choose from TMDB")).toBeTruthy();
		fireEvent.click(view.getByTitle("Choose from TMDB · en"));
		expect(artworkSelected).toBe(1);
		expect(navigations.at(-1)).toEqual({ to: "/admin/metadata/$id", params: { id: "meta-1" } });
	});
});

describe("media pages", () => {
	beforeEach(() => {
		routeParams = { id: "file-1" };
	});

	test("the header opens scan and re-identify pages instead of dialogs", () => {
		const file = {
			id: "file-1",
			fileName: "Show S01E01.mkv",
			metadataId: "meta-1",
			library: { type: "tv_shows" },
		};
		const view = render(
			<MediaFileHeader
				file={file as never}
				mediaFileId="file-1"
				isRefreshing={false}
				isUpdating={false}
				onRefresh={() => undefined}
				onSave={() => undefined}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Re-identify" }));
		expect(navigations.at(-1)).toEqual({ to: "/admin/media/$id/reidentify", params: { id: "file-1" } });
		fireEvent.click(view.getByRole("button", { name: "Scan file" }));
		expect(navigations.at(-1)).toEqual({ to: "/admin/media/$id/scan", params: { id: "file-1" } });
	});

	test("scan keeps the duration choice out of the write and shows a result on the page", async () => {
		const view = render(<ScanPage />);

		expect(view.queryByRole("dialog")).toBeNull();
		fireEvent.click(view.getByRole("button", { name: "Other time (seconds)" }));
		fireEvent.change(view.getByPlaceholderText("Time in seconds…"), { target: { value: "" } });
		fireEvent.click(view.getByRole("button", { name: "Run scan" }));
		expect(scanCalls).toEqual([]);
		fireEvent.change(view.getByPlaceholderText("Time in seconds…"), { target: { value: "120" } });
		fireEvent.click(view.getByRole("button", { name: "Run scan" }));

		await waitFor(() => expect(scanCalls).toEqual([{ mediaFileId: "file-1", durationSeconds: 120 }]));
	});

	test("re-identify reuses the shared identify panel and returns to the file after apply", () => {
		const view = render(<ReidentifyPage />);

		expect(view.queryByRole("dialog")).toBeNull();
		expect(view.getByText("Identify: Example Show")).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Apply match" }));
		expect(identifyApplied).toBe(1);
		expect(navigations.at(-1)).toEqual({ to: "/admin/media/$id", params: { id: "file-1" } });
	});
});

describe("curation panels", () => {
	test("match previews every selected path and confirms before writing", async () => {
		const onApplied = mock(() => undefined);
		const view = render(
			<CurationMatchPanel
				selected={[finding, { ...finding, filePath: "/media/Show S01E02.mkv" }]}
				onApplied={onApplied}
				onClose={() => undefined}
			/>,
		);

		expect(view.queryByRole("dialog")).toBeNull();
		fireEvent.change(view.getByLabelText("Metadata ID"), { target: { value: "meta-1" } });
		fireEvent.click(view.getByRole("button", { name: "Preview" }));
		view.rerender(
			<CurationMatchPanel
				selected={[finding, { ...finding, filePath: "/media/Show S01E02.mkv" }]}
				onApplied={onApplied}
				onClose={() => undefined}
			/>,
		);

		await waitFor(() => expect(view.getByText("2 files checked")).toBeTruthy());
		expect(matchCalls[0]).toEqual({
			libraryId: "lib-1",
			metadataId: "meta-1",
			filePaths: ["/media/Show S01E01.mkv", "/media/Show S01E02.mkv"],
			dryRun: true,
		});

		fireEvent.click(view.getByRole("button", { name: "Apply match" }));
		expect(view.getByText("Match 2 files?")).toBeTruthy();
		fireEvent.click(view.getAllByRole("button", { name: "Apply match" }).at(-1) as Element);

		await waitFor(() =>
			expect(matchCalls.at(-1)).toEqual({
				libraryId: "lib-1",
				metadataId: "meta-1",
				filePaths: ["/media/Show S01E01.mkv", "/media/Show S01E02.mkv"],
				dryRun: false,
			}),
		);
		expect(onApplied).toHaveBeenCalledTimes(1);
	});

	test("manual import is an inline panel with a status result", async () => {
		const onClose = mock(() => undefined);
		const view = render(<CurationImportPanel libraryId="lib-1" filePath="/media/Show S01E01.mkv" onClose={onClose} />);

		expect(view.queryByRole("dialog")).toBeNull();
		fireEvent.click(view.getByRole("button", { name: "Import" }));
		view.rerender(<CurationImportPanel libraryId="lib-1" filePath="/media/Show S01E01.mkv" onClose={onClose} />);

		await waitFor(() => expect(view.getByRole("status")).toBeTruthy());
		expect(importCalls).toEqual([{ libraryId: "lib-1", filePath: "/media/Show S01E01.mkv" }]);
		fireEvent.click(view.getByRole("button", { name: "Close" }));
		expect(onClose).toHaveBeenCalledTimes(1);
	});
});
