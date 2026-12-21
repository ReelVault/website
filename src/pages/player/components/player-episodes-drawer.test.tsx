import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { mePlaybackKeys } from "@/client/utils/query-keys";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource, mockRouter } from "@/test-utils/test-harness";

/**
 * The current episode row must expose programmatic "current" (`aria-current`),
 * like the chapter rows do — the visible badge alone is not announced when a
 * screen-reader user navigates the drawer by buttons. A failed episodes or
 * collection read is an error with a retry, never an empty season/body.
 */
ensureDom();
overwriteGetLocale(() => "en");

const searchState: { value: Record<string, unknown> } = { value: {} };
let episodesFailed = false;
let episodesFailedWithData = false;
let episodesRefetchCalls = 0;
let collectionFailed = false;
let collectionFailedWithData = false;
let collectionRefetchCalls = 0;
let collectionDetailsFailed = false;
let collectionDetailsRefetchCalls = 0;
let suggestionsFailed = false;
let suggestionsBatchCalls = 0;
let suggestionsData: Array<{
	metadataId: string;
	suggestion: { type: "continue" | "next_episode" | "new"; mediaFileId: string } | null;
	inWatchlist: boolean;
}> = [];
let collectionItemsData: Array<{ id: string; title: string; overview: string | null; images: [] }> | undefined;
let navigateCalls: Array<Record<string, unknown>> = [];
let useServerPreferredFile = false;

await mockRouter({
	useNavigate: () => (to: Record<string, unknown>) => {
		navigateCalls.push(to);

		return Promise.resolve();
	},
	useSearch: () => ({ ...searchState.value }),
});

await mock.module("@/pages/player/player-context", () => ({
	usePlayerInfo: () => ({ episodeId: "ep-2", mediaFileId: "file-2", metadataId: "meta-1" }),
	usePlayerNextEpisode: () => ({ currentEpisode: null }),
	usePlayerEpisodes: () => ({ seasons: [{ id: "season-1", seasonNumber: 1 }] }),
	usePlayerActions: () => ({ setUserPlayIntent: () => undefined, syncPlaybackProgress: () => Promise.resolve() }),
}));

await mockClientResource({
	me: {
		getPlaybackSuggestionsBatch: () => {
			suggestionsBatchCalls++;

			if (suggestionsFailed) return Promise.reject(new Error("offline"));

			return Promise.resolve({ suggestions: suggestionsData });
		},
	},
});

const collections = await import("@/client/hooks/use-collections");
await mock.module("@/client/hooks/use-collections", () => ({
	...collections,
	useCollectionDetails: () => ({
		data: undefined,
		isError: collectionDetailsFailed,
		refetch: () => {
			collectionDetailsRefetchCalls++;

			return Promise.resolve();
		},
	}),
}));

await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useMetadataCollection: () =>
		collectionFailed && !collectionFailedWithData
			? {
					data: undefined,
					isPending: false,
					isError: true,
					refetch: () => {
						collectionRefetchCalls++;

						return Promise.resolve();
					},
				}
			: {
					data: collectionItemsData ? { data: collectionItemsData } : undefined,
					isPending: false,
					isError: collectionFailedWithData,
					refetch: () => Promise.resolve(),
				},
}));

await mock.module("@/client/hooks/use-me-playback", () => ({
	usePlaybackProgress: () => ({ data: undefined }),
}));

await mock.module("@/client/hooks/use-episodes", () => ({
	useEpisodes: () =>
		episodesFailed && !episodesFailedWithData
			? {
					data: undefined,
					isPending: false,
					isError: true,
					refetch: () => {
						episodesRefetchCalls++;

						return Promise.resolve();
					},
				}
			: {
					data: {
						data: [
							{
								id: "ep-1",
								episodeNumber: 1,
								title: "First episode",
								overview: null,
								imageId: null,
								...(useServerPreferredFile
									? {
											preferredMediaFileId: "file-1b",
											mediaFiles: [
												{ id: "file-1", isDefault: true, duration: 600 },
												{ id: "file-1b", isDefault: false, duration: 600 },
											],
										}
									: { mediaFiles: [{ id: "file-1", isDefault: true, duration: 600 }] }),
							},
							{
								id: "ep-2",
								episodeNumber: 2,
								title: "Second episode",
								overview: null,
								imageId: null,
								mediaFiles: [{ id: "file-2", isDefault: true, duration: 600 }],
							},
						],
					},
					isPending: false,
					isError: episodesFailedWithData,
					refetch: () => Promise.resolve(),
				},
}));

const { act, cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");
const { PlayerEpisodesDrawer } = await import("@/pages/player/components/player-episodes-drawer");

const EPISODE_BUTTON_NAME = /episode/;
const COLLECTION_FILM_NAME = /Collection Film/;

function Wrapper({ children }: { children: ReactNode }) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

afterEach(() => {
	searchState.value = {};
	episodesFailed = false;
	episodesFailedWithData = false;
	episodesRefetchCalls = 0;
	collectionFailed = false;
	collectionFailedWithData = false;
	collectionRefetchCalls = 0;
	collectionDetailsFailed = false;
	collectionDetailsRefetchCalls = 0;
	suggestionsFailed = false;
	suggestionsBatchCalls = 0;
	suggestionsData = [];
	collectionItemsData = undefined;
	navigateCalls = [];
	useServerPreferredFile = false;
	cleanup();
});
afterAll(async () => {
	await act(async () => {
		// Flush pending scheduler work before the DOM globals are removed.
	});
	cleanup();
	unregisterDom();
});

describe("episodes drawer current row", () => {
	test("the current episode carries aria-current, the others do not", async () => {
		render(<PlayerEpisodesDrawer open onOpenChange={() => undefined} />, { wrapper: Wrapper });

		const episodeButtons = (await within(document.body).findAllByRole("button", { name: EPISODE_BUTTON_NAME })).filter((button) =>
			button.textContent.includes("episode"),
		);
		const current = episodeButtons.find((button) => button.textContent.includes("Second episode"));
		const other = episodeButtons.find((button) => button.textContent.includes("First episode"));

		expect(current?.getAttribute("aria-current")).toBe("true");
		expect(other?.getAttribute("aria-current")).toBeNull();
	});

	test("selecting an episode navigates to the server preferred file, not the default flag", async () => {
		useServerPreferredFile = true;
		render(<PlayerEpisodesDrawer open onOpenChange={() => undefined} />, { wrapper: Wrapper });

		const first = (await within(document.body).findAllByRole("button", { name: EPISODE_BUTTON_NAME })).find((button) =>
			button.textContent.includes("First episode"),
		);
		fireEvent.click(first as HTMLElement);

		await waitFor(() => expect(navigateCalls.length).toBeGreaterThan(0));
		expect(navigateCalls[0]?.params).toEqual({ id: "file-1b" });
	});

	test("a failed episodes read shows an error with a retry, not an empty season", async () => {
		episodesFailed = true;
		render(<PlayerEpisodesDrawer open onOpenChange={() => undefined} />, { wrapper: Wrapper });

		const view = within(document.body);

		expect(await view.findByText("Could not load episodes.")).toBeTruthy();
		expect(view.queryByText("No episodes available in this season.")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(episodesRefetchCalls).toBe(1));
	});

	test("a failed collection read shows an error with a retry, not an empty body", async () => {
		searchState.value = { collection: true, collectionId: "col-1" };
		collectionFailed = true;
		render(<PlayerEpisodesDrawer open onOpenChange={() => undefined} />, { wrapper: Wrapper });

		const view = within(document.body);

		expect(await view.findByText("Could not load this collection.")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(collectionRefetchCalls).toBe(1));
	});

	test("an empty collection after a successful read says so instead of rendering a blank body", async () => {
		searchState.value = { collection: true, collectionId: "col-1" };
		collectionItemsData = [];
		render(<PlayerEpisodesDrawer open onOpenChange={() => undefined} />, { wrapper: Wrapper });

		const view = within(document.body);

		expect(await view.findByText("This collection is empty.")).toBeTruthy();
	});

	test("a failed suggestions batch keeps the rows and offers a retry", async () => {
		searchState.value = { collection: true, collectionId: "col-1" };
		collectionItemsData = [{ id: "col-item-1", title: "Collection Film", overview: null, images: [] }];
		suggestionsFailed = true;
		render(<PlayerEpisodesDrawer open onOpenChange={() => undefined} />, { wrapper: Wrapper });

		const view = within(document.body);

		expect(await view.findByText("Could not load suggestions.")).toBeTruthy();
		const row = view.getByRole("button", { name: COLLECTION_FILM_NAME });
		expect((row as HTMLButtonElement).disabled).toBe(true);

		const callsBefore = suggestionsBatchCalls;
		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(suggestionsBatchCalls).toBeGreaterThan(callsBefore));
	});

	test("a failed suggestions refetch keeps the cached rows enabled and shows no failure note", async () => {
		searchState.value = { collection: true, collectionId: "col-1" };
		collectionItemsData = [{ id: "col-item-1", title: "Collection Film", overview: null, images: [] }];
		suggestionsData = [{ metadataId: "col-item-1", suggestion: { type: "next_episode", mediaFileId: "file-col-1" }, inWatchlist: false }];
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
		render(<PlayerEpisodesDrawer open onOpenChange={() => undefined} />, { wrapper });

		const view = within(document.body);
		const row = await view.findByRole("button", { name: COLLECTION_FILM_NAME });
		await waitFor(() => expect((row as HTMLButtonElement).disabled).toBe(false));

		suggestionsFailed = true;
		await act(async () => {
			await client.invalidateQueries({ queryKey: mePlaybackKeys.suggestionsBatch(["col-item-1"]) });
		});

		expect(view.queryByText("Could not load suggestions.")).toBeNull();
		const cachedRow = view.getByRole<HTMLButtonElement>("button", { name: COLLECTION_FILM_NAME });
		expect(cachedRow.disabled).toBe(false);
	});

	test("a failed episodes refetch with cached data keeps the rows clickable", async () => {
		episodesFailedWithData = true;
		render(<PlayerEpisodesDrawer open onOpenChange={() => undefined} />, { wrapper: Wrapper });

		const view = within(document.body);

		const episodeButtons = await view.findAllByRole("button", { name: EPISODE_BUTTON_NAME });
		expect(episodeButtons.some((button) => button.textContent.includes("First episode"))).toBe(true);
		expect(episodeButtons.some((button) => button.textContent.includes("Second episode"))).toBe(true);
		expect(view.queryByText("Could not load episodes.")).toBeNull();
	});

	test("a failed collection refetch with cached data keeps the rows clickable", async () => {
		searchState.value = { collection: true, collectionId: "col-1" };
		collectionItemsData = [{ id: "col-item-1", title: "Collection Film", overview: null, images: [] }];
		suggestionsData = [{ metadataId: "col-item-1", suggestion: { type: "next_episode", mediaFileId: "file-col-1" }, inWatchlist: false }];
		collectionFailedWithData = true;
		render(<PlayerEpisodesDrawer open onOpenChange={() => undefined} />, { wrapper: Wrapper });

		const view = within(document.body);

		const row = await view.findByRole("button", { name: COLLECTION_FILM_NAME });
		await waitFor(() => expect((row as HTMLButtonElement).disabled).toBe(false));
		expect(view.queryByText("Could not load this collection.")).toBeNull();
	});

	test("a failed collection details read is announced with a retry, not a silent fallback order", async () => {
		searchState.value = { collection: true, collectionId: "col-1" };
		collectionItemsData = [{ id: "col-item-1", title: "Collection Film", overview: null, images: [] }];
		collectionDetailsFailed = true;
		render(<PlayerEpisodesDrawer open onOpenChange={() => undefined} />, { wrapper: Wrapper });

		const view = within(document.body);

		expect(await view.findByText("Could not load this collection's details. Titles are shown by release date.")).toBeTruthy();
		expect(view.getByRole("button", { name: COLLECTION_FILM_NAME })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(collectionDetailsRefetchCalls).toBe(1));
	});
});
