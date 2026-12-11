import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { SeasonWithEpisodes } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The season action marks files only up to the last watched episode of the shown season. */

beforeAll(() => ensureDom());

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { overwriteGetLocale } = await import("@/paraglide/runtime");

overwriteGetLocale(() => "en");

const setWatchState = mock((input: { mediaFileIds: string[]; watched: boolean }) =>
	Promise.resolve({ updated: input.mediaFileIds.length }),
);

await mock.module("@/client/hooks/use-me-playback", () => ({
	usePlaybackMutations: () => ({
		resetProgress: mock(),
		isResetting: false,
		resettingMediaFileId: undefined,
		markAsWatched: mock(),
		isMarkingWatched: false,
		markingMediaFileId: undefined,
		unmarkWatched: mock(),
		isUnmarkingWatched: false,
		unmarkingMediaFileId: undefined,
		setWatchState,
		isSettingWatchState: false,
	}),
}));
const { SeasonWatchedUpToHere } = await import("@/pages/web/details/components/details-season-watched-up-to-here");

function renderAction(children: ReactNode) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}

type Episode = SeasonWithEpisodes["episodes"][number];

function makeEpisode(id: string, number: number, fileId?: string): Episode {
	const createdAt = new Date("2026-01-01T00:00:00.000Z");
	const file =
		fileId === undefined
			? []
			: [
					{
						id: fileId,
						bitRate: null,
						createdAt,
						duration: 600,
						edition: null,
						episodeId: id,
						fileName: `${fileId}.mkv`,
						filePath: `/media/${fileId}.mkv`,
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
						updatedAt: createdAt,
					},
				];

	return {
		id,
		seasonId: "season-1",
		episodeNumber: number,
		absoluteNumber: null,
		episodeType: "regular",
		title: `Episode ${number}`,
		overview: null,
		airDate: null,
		imageId: null,
		stableKey: `episode:${id}`,
		createdAt,
		updatedAt: createdAt,
		mediaFiles: file,
	};
}

const SEASON_ONE = [
	makeEpisode("s1e1", 1, "file-1"),
	makeEpisode("s1e2", 2, "file-2"),
	makeEpisode("s1e3", 3, "file-3"),
	makeEpisode("s1e4", 4, "file-4"),
];
const SEASON_TWO = [makeEpisode("s2e1", 1, "file-5"), makeEpisode("s2e2", 2, "file-6")];
const PROGRESS = {
	totalEpisodes: 6,
	completedEpisodes: 2,
	episodes: {
		s1e1: { status: "watched" },
		s1e3: { status: "in_progress", progress: { position: 120, duration: 600 } },
	},
};

afterEach(() => {
	cleanup();
	setWatchState.mockClear();
	for (const node of document.querySelectorAll("[data-testid='modal']")) node.remove();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("season up to here", () => {
	test("the button shows the boundary and sends only files up to it", () => {
		const view = renderAction(<SeasonWatchedUpToHere metadataId="title-1" episodes={SEASON_ONE} playback={PROGRESS} shortcutEnabled />);

		const button = view.getByRole("button", { name: "Mark watched through episode 3" });
		fireEvent.click(button);

		expect(setWatchState).toHaveBeenCalledWith({ mediaFileIds: ["file-1", "file-2", "file-3"], watched: true });
	});

	test("the w shortcut runs the same action outside inputs", () => {
		const view = renderAction(<SeasonWatchedUpToHere metadataId="title-1" episodes={SEASON_ONE} playback={PROGRESS} shortcutEnabled />);

		expect(view.getByRole("button", { name: "Mark watched through episode 3" })).toBeTruthy();
		fireEvent.keyDown(window, { key: "w" });

		expect(setWatchState).toHaveBeenCalledWith({ mediaFileIds: ["file-1", "file-2", "file-3"], watched: true });
	});

	test("the shortcut ignores typing targets and open dialogs", () => {
		const view = renderAction(
			<>
				<input data-testid="search" />
				<SeasonWatchedUpToHere metadataId="title-1" episodes={SEASON_ONE} playback={PROGRESS} shortcutEnabled />
			</>,
		);
		const input = view.getByTestId("search");
		input.focus();
		fireEvent.keyDown(input, { key: "w" });
		expect(setWatchState).not.toHaveBeenCalled();

		const modal = document.createElement("div");
		modal.setAttribute("data-testid", "modal");
		modal.setAttribute("role", "dialog");
		modal.setAttribute("data-state", "open");
		document.body.append(modal);
		fireEvent.keyDown(window, { key: "w" });
		expect(setWatchState).not.toHaveBeenCalled();
	});

	test("another season has its own boundary and does not answer the same shortcut", () => {
		const view = renderAction(
			<>
				<SeasonWatchedUpToHere metadataId="title-1" episodes={SEASON_ONE} playback={PROGRESS} shortcutEnabled />
				<SeasonWatchedUpToHere metadataId="title-1" episodes={SEASON_TWO} playback={PROGRESS} shortcutEnabled={false} />
			</>,
		);

		expect(view.getByRole("button", { name: "Mark watched through episode 3" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Mark watched through the last episode" }).hasAttribute("disabled")).toBe(true);

		fireEvent.keyDown(window, { key: "w" });

		expect(setWatchState).toHaveBeenCalledTimes(1);
		expect(setWatchState).toHaveBeenCalledWith({ mediaFileIds: ["file-1", "file-2", "file-3"], watched: true });
	});
});
