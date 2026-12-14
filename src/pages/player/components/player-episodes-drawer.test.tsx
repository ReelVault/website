import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The current episode row must expose programmatic "current" (`aria-current`),
 * like the chapter rows do — the visible badge alone is not announced when a
 * screen-reader user navigates the drawer by buttons.
 */
ensureDom();
overwriteGetLocale(() => "en");

await mockRouter({
	useNavigate: () => () => Promise.resolve(),
	useSearch: () => ({}),
});

await mock.module("@/pages/player/player-context", () => ({
	usePlayerInfo: () => ({ episodeId: "ep-2", mediaFileId: "file-2", metadataId: "meta-1" }),
	usePlayerNextEpisode: () => ({ currentEpisode: null }),
	usePlayerEpisodes: () => ({ seasons: [{ id: "season-1", seasonNumber: 1 }] }),
	usePlayerActions: () => ({ setUserPlayIntent: () => undefined, syncPlaybackProgress: () => Promise.resolve() }),
}));

const collections = await import("@/client/hooks/use-collections");
await mock.module("@/client/hooks/use-collections", () => ({
	...collections,
	useCollectionDetails: () => ({ data: undefined }),
}));

await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useMetadataCollection: () => ({ data: undefined }),
}));

await mock.module("@/client/hooks/use-me-playback", () => ({
	usePlaybackProgress: () => ({ data: undefined }),
}));

await mock.module("@/client/hooks/use-episodes", () => ({
	useEpisodes: () => ({
		data: {
			data: [
				{
					id: "ep-1",
					episodeNumber: 1,
					title: "First episode",
					overview: null,
					imageId: null,
					mediaFiles: [{ id: "file-1", isDefault: true, duration: 600 }],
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
	}),
}));

const { act, cleanup, render, within } = await import("@testing-library/react");
const { PlayerEpisodesDrawer } = await import("@/pages/player/components/player-episodes-drawer");

const EPISODE_BUTTON_NAME = /episode/;

function Wrapper({ children }: { children: ReactNode }) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

afterEach(cleanup);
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
});
