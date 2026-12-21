import { afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import type { EpisodeWithRelations, Season, SeasonProgress } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** A show with one regular season has no season level to pick: episodes render directly. */

/** Test fixture: a season row plus its episodes and optional server progress. */
type SeasonFixture = Season & { episodes: EpisodeWithRelations[]; progress?: SeasonProgress };

let currentSeasons: SeasonFixture[] = [];
let seasonsVariant: "success" | "cached-error" | "cold-error" = "success";
let episodesIndexCalls = 0;
let seasonsProgressRequested = false;
const requestedSeasonIds = new Set<string>();
let currentProfile: { id: string } | null = { id: "profile-1" };
let currentProgress: Record<string, unknown> = { totalEpisodes: 2, completedEpisodes: 1, episodes: {} };

beforeAll(() => ensureDom());
beforeEach(() => ensureDom());

// Other UI test files share these globals and remove them in their own teardown,
// so this file owns a storage object that survives their unregisterDom calls.
const originalLocalStorage: unknown = Reflect.get(globalThis, "localStorage");
const storageValues = new Map<string, string>();
const testStorage = {
	getItem: (key: string) => storageValues.get(key) ?? null,
	setItem: (key: string, value: string) => {
		storageValues.set(key, value);
	},
};
beforeEach(() => {
	Object.defineProperty(globalThis, "localStorage", { value: testStorage, configurable: true, writable: true });
	currentProgress = { totalEpisodes: 2, completedEpisodes: 1, episodes: {} };
	currentSeasons = [];
	seasonsVariant = "success";
	episodesIndexCalls = 0;
	seasonsProgressRequested = false;
	requestedSeasonIds.clear();
	currentProfile = { id: "profile-1" };
});

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { overwriteGetLocale } = await import("@/paraglide/runtime");

overwriteGetLocale(() => "en");

const SEASON_ONE_NAME = /Season 1/;
const SEASON_TWO_NAME = /Season 2/;
const SEASON_ONE_WATCHED = /Season 1: 1 of 1 episodes watched/;
const SEASON_TWO_WATCHED = /Season 2: 1 of 2 episodes watched/;
const SEASON_TWO_EMPTY = /Season 2: 0 of 0 episodes watched/;
const FLAT_SEASON_WATCHED = /Season 1: 2 of 2 episodes watched/;
const DOWNLOAD_SEASON_NAME = /Download season/;
const MockLazySeasonDownloadDialog = () => null;
const MockScrollArea = ({ children }: { children: ReactNode }) => <div>{children}</div>;
const MockScrollBar = () => null;
const MockDetailsEpisodes = ({ episodes }: { episodes: Array<{ id: string; title?: string | null }> }) => (
	<div data-testid="episodes">
		{episodes.map((episode) => (
			<span key={episode.id}>{episode.title ?? episode.id}</span>
		))}
	</div>
);

await mock.module("@/client/hooks/use-seasons", () => ({
	useSeasons: (_metadataId: string, options?: { includeProgress?: boolean }) => {
		seasonsProgressRequested = options?.includeProgress ?? false;

		return {
			data: seasonsVariant === "cold-error" ? undefined : { data: currentSeasons },
			isPending: false,
			isSuccess: seasonsVariant === "success",
			isError: seasonsVariant !== "success",
			error: seasonsVariant === "success" ? null : new Error("seasons read failed"),
			refetch: () => undefined,
		};
	},
}));
await mock.module("@/client/hooks/use-episodes", () => ({
	useSeasonEpisodes: (seasonId: string | null) => {
		if (seasonId !== null) requestedSeasonIds.add(seasonId);

		return {
			data: { data: currentSeasons.find((season) => season.id === seasonId)?.episodes ?? [] },
			isPending: false,
			isError: false,
			error: null,
			refetch: () => undefined,
		};
	},
	useEpisodesIndex: () => {
		episodesIndexCalls++;

		return {
			data: { data: currentSeasons.flatMap((season) => season.episodes) },
		};
	},
}));
await mock.module("@/client/hooks/use-me-playback", () => ({
	usePlaybackProgress: () => ({ data: currentProgress }),
	usePlaybackMutations: () => ({ setWatchState: () => undefined, isSettingWatchState: false }),
}));
await mock.module("@/client/hooks/use-current-profile", () => ({ useCurrentUser: () => ({ profile: currentProfile }) }));
await mock.module("@/components/lazy-dialogs", () => ({ LazySeasonDownloadDialog: MockLazySeasonDownloadDialog }));
await mock.module("@/components/ui/scroll-area", () => ({ ScrollArea: MockScrollArea, ScrollBar: MockScrollBar }));
await mock.module("@/hooks/use-in-view", () => ({ useInView: () => ({ ref: () => undefined, inView: true }) }));
await mock.module("@/pages/web/details/components/details-episodes", () => ({ DetailsEpisodes: MockDetailsEpisodes }));

const { DetailsSeasons } = await import("@/pages/web/details/sections/details-seasons");

/** The season-level watched action uses React Query, so the fixture needs a provider. */
function renderSeasons(metadataId: string, actions?: Parameters<typeof DetailsSeasons>[0]["actions"]) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return render(
		<QueryClientProvider client={client}>
			<DetailsSeasons metadataId={metadataId} actions={actions} />
		</QueryClientProvider>,
	);
}

function filesFor(episodeId: string): EpisodeWithRelations["mediaFiles"] {
	const createdAt = "2026-01-01T00:00:00.000Z";

	return [
		{
			id: `${episodeId}-file`,
			createdAt,
			updatedAt: createdAt,
			bitRate: null,
			duration: 600,
			edition: null,
			episodeId,
			fileName: `${episodeId}.mkv`,
			formatName: null,
			isDefault: true,
			isEnabled: true,
			libraryId: "library-1",
			metadataId: "title-1",
			movieId: null,
			qualityTag: null,
			size: 1000,
			source: null,
			sourceMtimeMs: null,
		},
	];
}

function makeSeason(id: string, seasonNumber: number, titles: string[], progress?: SeasonProgress): SeasonFixture {
	const createdAt = "2026-01-01T00:00:00.000Z";

	return {
		id,
		metadataId: "title-1",
		seasonNumber,
		name: null,
		overview: null,
		airDate: null,
		imageId: null,
		stableKey: `season:${seasonNumber}`,
		status: null,
		createdAt,
		updatedAt: createdAt,
		episodes: titles.map((title, index) => ({
			id: `${id}-e${index + 1}`,
			seasonId: id,
			episodeNumber: index + 1,
			absoluteNumber: null,
			episodeType: seasonNumber === 0 ? "special" : "regular",
			title,
			overview: null,
			airDate: null,
			imageId: null,
			stableKey: `${id}-e${index + 1}`,
			createdAt,
			updatedAt: createdAt,
			mediaFiles: filesFor(`${id}-e${index + 1}`),
		})),
		...(progress ? { progress } : {}),
	};
}

function headings(container: HTMLElement): Array<string | null> {
	return Array.from(container.querySelectorAll("h2"), (node) => node.textContent);
}

function episodeLists(container: HTMLElement): Array<string | null> {
	return Array.from(container.querySelectorAll('[data-testid="episodes"]'), (node) => node.textContent);
}

afterEach(() => {
	cleanup();
});

registerDomSuite(() => {
	mock.restore();
	if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
	else Object.defineProperty(globalThis, "localStorage", { value: originalLocalStorage, configurable: true, writable: true });
});

describe("details seasons", () => {
	test("one regular season renders its episodes directly under Episodes", () => {
		currentSeasons = [makeSeason("s1", 1, ["Pilot", "The second"])];

		const view = renderSeasons("title-flat");

		expect(headings(view.container)).toEqual(["Episodes"]);
		expect(view.container.textContent).not.toContain("Seasons & episodes");
		expect(view.container.textContent).not.toContain("Season 1");
		expect(episodeLists(view.container)).toEqual(["PilotThe second"]);
	});

	test("two seasons keep the season selector and only show the picked season", () => {
		currentSeasons = [makeSeason("s1", 1, ["S1E1"]), makeSeason("s2", 2, ["S2E1"])];

		const view = renderSeasons("title-multi");

		expect(headings(view.container)).toEqual(["Seasons & episodes"]);
		expect(view.container.textContent).toContain("Season 1");
		expect(view.container.textContent).toContain("Season 2");
		expect(episodeLists(view.container)).toEqual(["S1E1"]);

		fireEvent.click(view.getByRole("button", { name: SEASON_TWO_NAME }));

		expect(episodeLists(view.container)).toEqual(["S2E1"]);
	});

	test("the picked season button announces itself as pressed, the others do not", () => {
		currentSeasons = [makeSeason("s1", 1, ["S1E1"]), makeSeason("s2", 2, ["S2E1"])];

		const view = renderSeasons("title-multi-pressed");

		const first = view.getByRole("button", { name: SEASON_ONE_NAME });
		const second = view.getByRole("button", { name: SEASON_TWO_NAME });

		expect(first.getAttribute("aria-pressed")).toBe("true");
		expect(second.getAttribute("aria-pressed")).toBe("false");

		fireEvent.click(second);

		expect(first.getAttribute("aria-pressed")).toBe("false");
		expect(second.getAttribute("aria-pressed")).toBe("true");
	});

	test("specials stay in a separate section next to the flat regular season", () => {
		currentSeasons = [makeSeason("s1", 1, ["Regular"]), makeSeason("s0", 0, ["Special"])];

		const view = renderSeasons("title-specials");

		expect(headings(view.container)).toEqual(["Episodes", "Specials"]);
		expect(view.container.textContent).not.toContain("Season 1");
		expect(view.container.textContent).not.toContain("Special episodes");
		expect(episodeLists(view.container)).toEqual(["Regular", "Special"]);
	});

	test("the flat layout shows watched progress and a check near the Episodes heading", () => {
		currentSeasons = [makeSeason("s1", 1, ["Pilot", "Second"])];
		currentProgress = {
			totalEpisodes: 2,
			completedEpisodes: 2,
			episodes: {},
			fileProgress: { "s1-e1-file": { status: "watched" }, "s1-e2-file": { status: "watched" } },
		};

		const view = renderSeasons("title-watched");

		const status = view.getByRole("img", { name: FLAT_SEASON_WATCHED });
		expect(status.textContent).toContain("2/2");
		expect(status.querySelector("svg")).not.toBeNull();
	});

	test("season buttons keep both labels and show their own progress", () => {
		currentSeasons = [
			makeSeason("s1", 1, ["S1E1"], { watchedCount: 1, totalCount: 1, percent: 100 }),
			makeSeason("s2", 2, ["S2E1", "S2E2"], { watchedCount: 1, totalCount: 2, percent: 50 }),
		];
		currentProgress = {
			totalEpisodes: 3,
			completedEpisodes: 2,
			episodes: {},
			fileProgress: { "s1-e1-file": { status: "watched" }, "s2-e1-file": { status: "watched" } },
		};

		const view = renderSeasons("title-multi-watched");

		const first = view.getByRole("button", { name: SEASON_ONE_WATCHED });
		expect(first.textContent).toContain("Season 1");
		expect(first.textContent).toContain("S1");
		expect(first.textContent).toContain("1/1");
		expect(first.querySelector("svg")).not.toBeNull();

		const second = view.getByRole("button", { name: SEASON_TWO_WATCHED });
		expect(second.textContent).toContain("Season 2");
		expect(second.textContent).toContain("S2");
		expect(second.textContent).toContain("1/2");
		expect(second.querySelector("svg")).toBeNull();
	});

	test("the picker renders server season progress without any all-episodes request, and the picked season still loads its episodes", () => {
		currentSeasons = [
			makeSeason("s1", 1, ["S1E1"], { watchedCount: 1, totalCount: 1, percent: 100 }),
			makeSeason("s2", 2, ["S2E1", "S2E2"], { watchedCount: 1, totalCount: 2, percent: 50 }),
		];
		// Playback reports nothing watched, so episode-derived counts would be zero:
		// the rendered counts can only come from the seasons payload.
		currentProgress = { totalEpisodes: 3, completedEpisodes: 0, episodes: {}, fileProgress: {} };

		const view = renderSeasons("title-progress-payload");

		const first = view.getByRole("button", { name: SEASON_ONE_WATCHED });
		expect(first.textContent).toContain("1/1");
		expect(first.querySelector("svg")).not.toBeNull();
		const second = view.getByRole("button", { name: SEASON_TWO_WATCHED });
		expect(second.textContent).toContain("1/2");
		expect(second.querySelector("svg")).toBeNull();

		expect(seasonsProgressRequested).toBe(true);
		expect(episodesIndexCalls).toBe(0);
		expect([...requestedSeasonIds]).toEqual(["s1"]);
		expect(episodeLists(view.container)).toEqual(["S1E1"]);

		fireEvent.click(second);

		expect(episodeLists(view.container)).toEqual(["S2E1S2E2"]);
		expect(requestedSeasonIds.has("s2")).toBe(true);
		expect(episodesIndexCalls).toBe(0);
	});

	test("a season without server progress falls back to the previous empty rendering", () => {
		currentSeasons = [
			makeSeason("s1", 1, ["S1E1"], { watchedCount: 1, totalCount: 1, percent: 100 }),
			makeSeason("s2", 2, ["S2E1", "S2E2"]),
		];
		currentProgress = { totalEpisodes: 3, completedEpisodes: 1, episodes: {}, fileProgress: {} };

		const view = renderSeasons("title-progress-fallback");

		const first = view.getByRole("button", { name: SEASON_ONE_WATCHED });
		expect(first.querySelector("svg")).not.toBeNull();

		const second = view.getByRole("button", { name: SEASON_TWO_EMPTY });
		expect(second.textContent).toContain("0/0");
		expect(second.querySelector("svg")).toBeNull();
		expect(episodesIndexCalls).toBe(0);
	});

	test("a server download refusal stays visible at the season download action", () => {
		currentSeasons = [makeSeason("s1", 1, ["Pilot"])];

		const view = renderSeasons("title-download-refused", { download: { allowed: false, code: "download.disabled" } });

		expect(view.getByText("Downloads are turned off on this server.")).toBeTruthy();
		const button = view.getByRole("button", { name: DOWNLOAD_SEASON_NAME });
		const describedBy = button.getAttribute("aria-describedby") as string;
		expect(describedBy).toBeTruthy();
		expect(view.container.querySelector(`[id="${describedBy}"]`)?.textContent).toBe("Downloads are turned off on this server.");
	});

	test("a failed refetch keeps the cached seasons and their buttons", () => {
		currentSeasons = [makeSeason("s1", 1, ["S1E1"]), makeSeason("s2", 2, ["S2E1"])];
		seasonsVariant = "cached-error";

		const view = renderSeasons("title-cached-error");

		expect(view.container.textContent).toContain("Season 1");
		expect(view.container.textContent).toContain("Season 2");
		expect(view.container.textContent).not.toContain("Could not fetch");
		expect(episodeLists(view.container)).toEqual(["S1E1"]);
	});

	test("a cold failure without cached seasons shows the error state", () => {
		currentSeasons = [makeSeason("s1", 1, ["S1E1"])];
		seasonsVariant = "cold-error";

		const view = renderSeasons("title-cold-error");

		expect(view.container.textContent).toContain("Could not fetch");
		expect(episodeLists(view.container)).toEqual([]);
	});

	test("a saved season is picked up when the profile resolves after mount", () => {
		currentSeasons = [makeSeason("s1", 1, ["S1E1"]), makeSeason("s2", 2, ["S2E1"])];
		storageValues.set("reelvault:season:profile-1:title-late-profile", "s2");
		currentProfile = null;

		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = render(
			<QueryClientProvider client={client}>
				<DetailsSeasons metadataId="title-late-profile" />
			</QueryClientProvider>,
		);
		expect(episodeLists(view.container)).toEqual(["S1E1"]);

		currentProfile = { id: "profile-1" };
		view.rerender(
			<QueryClientProvider client={client}>
				<DetailsSeasons metadataId="title-late-profile" />
			</QueryClientProvider>,
		);

		expect(episodeLists(view.container)).toEqual(["S2E1"]);
	});
});
