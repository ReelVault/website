import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { UpNextEpisode } from "@/client/episode-navigation-types";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The end-screen queue is rendered in server order and hands the resume point to the player URL. */

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());

overwriteGetLocale(() => "en");

const navigate = mock((_options: unknown) => Promise.resolve());
const syncPlaybackProgress = mock(() => Promise.resolve());
const setUserPlayIntent = mock((_playing: boolean) => undefined);
let queue: UpNextEpisode[] = [];
let nextEpisode: { mediaFileId: string } | null = null;

await mock.module("@tanstack/react-router", () => ({
	useNavigate: () => navigate,
	useSearch: () => ({ collection: false, collectionId: undefined, resume: undefined }),
}));

await mock.module("@/client/hooks/use-episode-navigation", () => ({
	useUpNext: () => ({ data: { data: queue }, isPending: false }),
	useEpisodeNeighbors: () => ({ data: undefined, isPending: true }),
}));

await mock.module("@/pages/player/player-context", () => ({
	usePlayerActions: () => ({
		syncPlaybackProgress,
		setUserPlayIntent,
		videoRef: { current: null },
	}),
	usePlayerInfo: () => ({ mediaFileId: "file-0", metadataId: "show-1", duration: 120 }),
	usePlayerNextEpisode: () => ({
		nextEpisode,
		playNextEpisode: mock(),
		isNextEpisodeDismissed: false,
		setIsNextEpisodeDismissed: mock(),
		autoplay: false,
	}),
	usePlayerStatus: () => ({ canPlay: true, playerError: false }),
	usePlayerTime: () => ({ currentTime: 110, finishTime: "02:00" }),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { PlayerNextEpisodeOverlay } = await import("@/pages/player/components/player-next-episode-overlay");

const ENTRY = (episodeId: string, number: number, overrides: Partial<UpNextEpisode> = {}): UpNextEpisode => ({
	episodeId,
	mediaFileId: `file-${number}`,
	title: `Episode ${number}`,
	seasonNumber: 1,
	episodeNumber: number,
	available: true,
	reason: "next_episode",
	resumePositionSeconds: null,
	...overrides,
});

afterEach(() => {
	cleanup();
	navigate.mockClear();
	syncPlaybackProgress.mockClear();
	setUserPlayIntent.mockClear();
	queue = [];
	nextEpisode = null;
});

describe("player up-next overlay", () => {
	test("renders the five server rows in the order received with their reason labels", () => {
		queue = [
			ENTRY("e-1", 1, { reason: "resume", resumePositionSeconds: 45 }),
			ENTRY("e-2", 2, { reason: "unwatched" }),
			ENTRY("e-3", 3),
			ENTRY("e-4", 4, { reason: "rewatch" }),
			ENTRY("e-5", 5, { available: false, mediaFileId: null }),
		];

		const { getAllByRole, getByText } = render(<PlayerNextEpisodeOverlay />);
		const labels = getAllByRole("button")
			.map((button) => button.getAttribute("aria-label") ?? "")
			.filter((label) => label.startsWith("S1:E"));

		expect(labels).toEqual([
			"S1:E1 - Episode 1 — Resume",
			"S1:E2 - Episode 2 — Unwatched",
			"S1:E3 - Episode 3 — Next episode",
			"S1:E4 - Episode 4 — Rewatch",
			"S1:E5 - Episode 5 — Unavailable",
		]);
		expect(getByText("Up next")).toBeTruthy();
		expect(
			getAllByRole("button").filter((button) => button.getAttribute("aria-label")?.startsWith("S1:E") && button.hasAttribute("disabled")),
		).toHaveLength(1);
	});

	test("selecting a row starts playback at the server resume position", () => {
		queue = [ENTRY("e-1", 1, { reason: "resume", resumePositionSeconds: 45 })];

		const { getAllByRole } = render(<PlayerNextEpisodeOverlay />);
		fireEvent.click(
			getAllByRole("button").find((button) => button.getAttribute("aria-label")?.startsWith("S1:E1")) ?? document.createElement("button"),
		);

		expect(setUserPlayIntent).toHaveBeenCalledWith(true);
		expect(syncPlaybackProgress).toHaveBeenCalled();
		expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ params: { id: "file-1" }, search: { resume: 45 } }));
	});

	test("shows an empty state when the server has no upcoming episodes", () => {
		queue = [];
		nextEpisode = { mediaFileId: "file-next" };

		const { getByTestId } = render(<PlayerNextEpisodeOverlay />);

		expect(getByTestId("up-next-empty").textContent).toBe("No upcoming episodes");
	});
});
