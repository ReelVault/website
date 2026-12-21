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
const BACKDROPS_TAB_NAME = /Backdrops/;
const POSTERS_TAB_NAME = /Posters/;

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
let artworkSaveFailureUrls = new Set<string>();
let savedImages: Array<{ imageType: string; data: { id: string; updatedAt: string } }> = [];
let guardHasChanges = false;
let artworkOptionsFailed = false;
let artworkOptionsEmpty = false;
let artworkRefetchCalls = 0;

await mock.module("@/client/hooks/use-admin-metadata-editor", () => ({
	useAdminMetadataEditor: () => ({
		metadataQuery: { data: { ...metadata, images: savedImages }, isLoading: false, isError: false },
	}),
	useMetadataArtwork: (_id: string, type: string) => ({
		optionsQuery: artworkOptionsFailed
			? {
					data: undefined,
					isLoading: false,
					isError: true,
					error: new Error("offline"),
					refetch: () => {
						artworkRefetchCalls += 1;

						return Promise.resolve();
					},
				}
			: {
					data: artworkOptionsEmpty ? [] : artworkOptions.filter((option) => option.type === type),
					isLoading: false,
					isError: false,
					error: null,
					refetch: () => Promise.resolve(),
				},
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

await mock.module("@/hooks/use-unsaved-changes-guard", () => ({
	useUnsavedChangesGuard: (hasChanges: boolean) => {
		guardHasChanges = hasChanges;

		return { leaveRequested: false, answerLeave: () => undefined };
	},
}));

const trickplayMock = await import("@/client/hooks/use-admin-trickplay");
await mock.module("@/client/hooks/use-admin-trickplay", () => ({
	...trickplayMock,
	useDeleteTrickplay: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
}));

await mockRouter({
	useNavigate: () => (options: { to: string; params?: { id: string } }) => {
		navigations.push(options);

		return Promise.resolve();
	},
	useParams: () => routeParams,
	useSearch: () => routeSearch,
});

const ArtworkPage = (await import("@/pages/admin/metadata/$id/artwork-page")).default;

beforeEach(() => {
	navigations.length = 0;
	routeParams = { id: "meta-1" };
	routeSearch = {};
	artworkMutateCalls.length = 0;
	artworkSaveCalls.length = 0;
	artworkSaveFailureUrls = new Set();
	savedImages = [];
	guardHasChanges = false;
	artworkOptionsFailed = false;
	artworkOptionsEmpty = false;
	artworkRefetchCalls = 0;
});

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

describe("metadata pages", () => {
	test("artwork shows one type at a time behind the tab switch, and a click only stages the image", () => {
		const view = render(<ArtworkPage />);

		expect(view.queryByRole("dialog")).toBeNull();
		expect(view.getByText("Title artwork")).toBeTruthy();
		expect(view.getByTitle("Choose from TMDB · en")).toBeTruthy();
		expect(view.queryByTitle("Choose from TMDB")).toBeNull();
		fireEvent.click(view.getByRole("tab", { name: BACKDROPS_TAB_NAME }));
		expect(view.queryByTitle("Choose from TMDB · en")).toBeNull();
		fireEvent.click(view.getByTitle("Choose from TMDB"));

		expect(artworkMutateCalls).toEqual([]);
		expect(artworkSaveCalls).toEqual([]);
		expect(navigations).toEqual([]);
		expect(view.getByTitle("Choose from TMDB").getAttribute("aria-pressed")).toBe("true");
		expect(guardHasChanges).toBe(true);
	});

	test("save applies both staged types together, stays on the page and clears the staged state", async () => {
		const view = render(<ArtworkPage />);

		fireEvent.click(view.getByTitle("Choose from TMDB · en"));
		fireEvent.click(view.getByRole("tab", { name: BACKDROPS_TAB_NAME }));
		fireEvent.click(view.getByTitle("Choose from TMDB"));
		expect(view.getAllByText("Not saved")).toHaveLength(2);

		fireEvent.click(view.getByRole("button", { name: "Save changes" }));

		await waitFor(() => expect(artworkSaveCalls).toEqual([artworkOptions[0], artworkOptions[1]]));
		await waitFor(() => expect(view.queryByText("Not saved")).toBeNull());
		expect(artworkMutateCalls).toEqual([]);
		expect(navigations).toEqual([]);
		expect(guardHasChanges).toBe(false);
	});

	test("discard clears the staged choices without writing and disables Save", () => {
		const view = render(<ArtworkPage />);

		fireEvent.click(view.getByTitle("Choose from TMDB · en"));
		expect(view.getByRole("button", { name: "Save changes" }).hasAttribute("disabled")).toBe(false);
		fireEvent.click(view.getByRole("button", { name: "Discard" }));

		expect(view.queryByText("Not saved")).toBeNull();
		expect(view.getByTitle("Choose from TMDB · en").getAttribute("aria-pressed")).toBe("false");
		expect(view.getByRole("button", { name: "Save changes" }).hasAttribute("disabled")).toBe(true);
		expect(artworkSaveCalls).toEqual([]);
		expect(artworkMutateCalls).toEqual([]);
		expect(guardHasChanges).toBe(false);
	});

	test("a failed save keeps its choice pending and still applies the other type", async () => {
		artworkSaveFailureUrls = new Set(["https://img/backdrop.jpg"]);
		const view = render(<ArtworkPage />);

		fireEvent.click(view.getByTitle("Choose from TMDB · en"));
		fireEvent.click(view.getByRole("tab", { name: BACKDROPS_TAB_NAME }));
		fireEvent.click(view.getByTitle("Choose from TMDB"));
		fireEvent.click(view.getByRole("button", { name: "Save changes" }));

		await waitFor(() => expect(view.getAllByText("Not saved")).toHaveLength(1));
		expect(artworkSaveCalls).toHaveLength(2);
		expect(view.getByRole("button", { name: "Save changes" }).hasAttribute("disabled")).toBe(false);
		expect(guardHasChanges).toBe(true);
	});

	test("the preview reset clears only its own type, and a preview tile switches the tab", () => {
		const view = render(<ArtworkPage />);

		fireEvent.click(view.getByTitle("Choose from TMDB · en"));
		fireEvent.click(view.getByRole("tab", { name: BACKDROPS_TAB_NAME }));
		fireEvent.click(view.getByTitle("Choose from TMDB"));
		expect(view.getAllByText("Not saved")).toHaveLength(2);

		fireEvent.click(view.getAllByRole("button", { name: "Reset" })[0] as Element);
		expect(view.getAllByText("Not saved")).toHaveLength(1);
		expect(view.getByRole("tab", { name: BACKDROPS_TAB_NAME }).getAttribute("aria-selected")).toBe("true");

		fireEvent.click(view.getByRole("button", { name: "Poster" }));
		expect(view.getByRole("tab", { name: POSTERS_TAB_NAME }).getAttribute("aria-selected")).toBe("true");
		expect(view.getAllByText("Not saved")).toHaveLength(1);
		expect(artworkSaveCalls).toEqual([]);
	});

	test("the preview shows the saved poster until a different one is staged", () => {
		savedImages = [{ imageType: "poster", data: { id: "img-poster-1", updatedAt: "2026-01-01T00:00:00.000Z" } }];
		const view = render(<ArtworkPage />);

		expect(view.getByText("Current poster")).toBeTruthy();
		expect(view.getByText("None saved yet")).toBeTruthy();
		fireEvent.click(view.getByTitle("Choose from TMDB · en"));
		expect(view.queryByText("Current poster")).toBeNull();
		expect(view.getByText("Not saved")).toBeTruthy();
	});

	test("a failed candidates read shows an error with a retry, not a claim of no artwork", async () => {
		artworkOptionsFailed = true;
		const view = render(<ArtworkPage />);

		expect(view.getByText("Could not load data")).toBeTruthy();
		expect(view.queryByText("No artwork available")).toBeNull();
		expect(view.queryByText("No artwork suggestions of this type from the metadata providers.")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(artworkRefetchCalls).toBeGreaterThan(0));
	});

	test("a successful empty candidates read still says there is no artwork", () => {
		artworkOptionsEmpty = true;
		const view = render(<ArtworkPage />);

		expect(view.getByText("No artwork available")).toBeTruthy();
		expect(view.queryByText("Could not load data")).toBeNull();
	});

	test("artwork preselects the backdrop tab when the clicked slot was a backdrop", () => {
		routeSearch = { type: "backdrop" };
		const view = render(<ArtworkPage />);

		expect(view.getByRole("tab", { name: BACKDROPS_TAB_NAME }).getAttribute("aria-selected")).toBe("true");
		expect(view.queryByTitle("Choose from TMDB · en")).toBeNull();
		expect(view.getByTitle("Choose from TMDB")).toBeTruthy();
	});
});
