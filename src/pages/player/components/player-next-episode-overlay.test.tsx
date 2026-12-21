import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { UpNextEntry } from "@reelvault/sdk/client";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The end-screen queue is rendered in server order and hands the resume point to the player URL. */

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());

overwriteGetLocale(() => "en");

const navigate = mock((_options: unknown) => Promise.resolve());
const syncPlaybackProgress = mock(() => Promise.resolve());
const setUserPlayIntent = mock((_playing: boolean) => undefined);
const playNextEpisode = mock(() => undefined);
let queue: UpNextEntry[] = [];
let queuePending = false;
let queueFailed = false;
let nextEpisode: { mediaFileId: string } | null = null;
let pathname = "/player/file-0";
let currentTimeValue = 110;
let autoplayValue = false;

await mock.module("@tanstack/react-router", () => ({
	useNavigate: () => navigate,
	useLocation: (options?: { select?: (loc: { pathname: string }) => unknown }) =>
		options?.select ? options.select({ pathname }) : { pathname },
	useSearch: () => ({ collection: false, collectionId: undefined, resume: undefined }),
}));

await mock.module("@/client/hooks/use-episode-navigation", () => ({
	useUpNext: () => ({
		data: { data: queue },
		isPending: queuePending,
		isError: queueFailed,
		isSuccess: !(queuePending || queueFailed),
	}),
	useEpisodeNeighbors: () => ({ data: undefined, isPending: true }),
}));

await mock.module("@/pages/player/player-context", () => ({
	usePlayerCast: () => ({ isAvailable: false, phase: "idle" }),
	usePlayerActions: () => ({
		syncPlaybackProgress,
		setUserPlayIntent,
		videoRef: { current: null },
	}),
	usePlayerInfo: () => ({ mediaFileId: "file-0", metadataId: "show-1", duration: 120 }),
	usePlayerNextEpisode: () => ({
		nextEpisode,
		playNextEpisode,
		isNextEpisodeDismissed: false,
		setIsNextEpisodeDismissed: mock(),
		autoplay: autoplayValue,
	}),
	usePlayerStatus: () => ({ canPlay: true, playerError: false }),
	usePlayerTime: () => ({ currentTime: currentTimeValue, finishTime: "02:00" }),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { PlayerNextEpisodeOverlay } = await import("@/pages/player/components/player-next-episode-overlay");

const ENTRY = (episodeId: string, number: number, overrides: Partial<UpNextEntry> = {}): UpNextEntry => ({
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
	playNextEpisode.mockClear();
	queue = [];
	queuePending = false;
	queueFailed = false;
	nextEpisode = null;
	pathname = "/player/file-0";
	currentTimeValue = 110;
	autoplayValue = false;
});

describe("player up-next overlay", () => {
	// Server order and reason-label values are owned by tests/player-up-next-queue.test.ts;
	// this file keeps the interaction wiring: selection and the empty state.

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

	test("autoplay advances at the end while on the player route", () => {
		nextEpisode = { mediaFileId: "file-next" };
		autoplayValue = true;
		currentTimeValue = 120;

		render(<PlayerNextEpisodeOverlay />);

		expect(playNextEpisode).toHaveBeenCalledTimes(1);
	});

	test("autoplay does not advance away from the player route", () => {
		nextEpisode = { mediaFileId: "file-next" };
		autoplayValue = true;
		currentTimeValue = 120;
		pathname = "/dashboard";

		render(<PlayerNextEpisodeOverlay />);

		expect(playNextEpisode).not.toHaveBeenCalled();
	});

	test("shows an empty state when the server has no upcoming episodes", () => {
		queue = [];
		nextEpisode = { mediaFileId: "file-next" };

		const { getByTestId } = render(<PlayerNextEpisodeOverlay />);

		expect(getByTestId("up-next-empty").textContent).toBe("No upcoming episodes");
	});

	test("does not claim an empty queue while the queue read is pending", () => {
		queuePending = true;
		nextEpisode = { mediaFileId: "file-next" };

		const { queryByTestId, queryByText } = render(<PlayerNextEpisodeOverlay />);

		expect(queryByText("No upcoming episodes")).toBeNull();
		expect(queryByTestId("up-next-empty")).toBeNull();
	});

	test("keeps the cached queue rows visible when a refetch fails, with no next episode to show", () => {
		queue = [ENTRY("e-1", 1, { reason: "resume" })];
		queueFailed = true;

		const view = render(<PlayerNextEpisodeOverlay />);

		const row = view.getAllByRole("button").find((button) => button.getAttribute("aria-label")?.startsWith("S1:E1"));
		expect(row).toBeTruthy();
		expect(view.queryByTestId("up-next-empty")).toBeNull();
		expect(view.queryByText("No upcoming episodes")).toBeNull();
	});

	test("does not claim an empty queue when the queue read failed", () => {
		queueFailed = true;
		nextEpisode = { mediaFileId: "file-next" };

		const { queryByTestId, queryByText } = render(<PlayerNextEpisodeOverlay />);

		expect(queryByText("No upcoming episodes")).toBeNull();
		expect(queryByTestId("up-next-empty")).toBeNull();
	});
});
