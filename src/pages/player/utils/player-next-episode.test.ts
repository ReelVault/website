import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
	getNextEpisodeLabel,
	getNextEpisodeSubLabel,
	isNextEpisodeOverlayVisible,
	isNextEpisodeOverlayWindowOpen,
	releaseYearOf,
	toCurrentEpisodeInfo,
	toNextEpisodeInfo,
	toNextEpisodeSuggestion,
} from "@/pages/player/utils/player-next-episode";

const RESOLVE_NEXT_EPISODE_WITH_EPISODES = /resolveNextEpisode\(\{[^}]*episodes/s;

const SRC = join(import.meta.dir, "..", "..", "..");

describe("server-owned next episode", () => {
	test("navigates to the media file the server selected", () => {
		const next = toNextEpisodeInfo({ type: "next_episode", mediaFileId: "server-picked-file" });

		expect(next?.type).toBe("next_episode");
		expect(next?.mediaFileId).toBe("server-picked-file");
	});

	test("keeps no target when the server sends null", () => {
		expect(toNextEpisodeInfo(null)).toBeNull();
	});

	test("hides the overlay when the server has no next episode", () => {
		const visible = isNextEpisodeOverlayVisible({
			nextEpisode: null,
			canPlay: true,
			playerError: false,
			isDismissed: false,
			shouldShow: true,
		});

		expect(visible).toBe(false);
	});

	test("the shared timing window opens near the end and past the opening seconds", () => {
		expect(isNextEpisodeOverlayWindowOpen(70, 100)).toBe(true);
		expect(isNextEpisodeOverlayWindowOpen(69, 100)).toBe(false);
		expect(isNextEpisodeOverlayWindowOpen(10, 35)).toBe(false);
		expect(isNextEpisodeOverlayWindowOpen(11, 35)).toBe(true);
		expect(isNextEpisodeOverlayWindowOpen(100, 100)).toBe(true);
	});

	test("shows the overlay for a server suggestion near the end", () => {
		const next = toNextEpisodeInfo({ type: "next_episode", mediaFileId: "server-picked-file" });
		const visible = isNextEpisodeOverlayVisible({
			nextEpisode: next,
			canPlay: true,
			playerError: false,
			isDismissed: false,
			shouldShow: true,
		});

		expect(visible).toBe(true);
	});

	test("labels the next episode with the server's season, episode and title", () => {
		const next = toNextEpisodeInfo({
			type: "next_episode",
			mediaFileId: "server-picked-file",
			seasonNumber: 2,
			episodeNumber: 5,
			episodeTitle: "The Long Night",
			seriesTitle: "Winterfell Chronicles",
			year: 2024,
		});

		const label = next === null ? "no-target" : getNextEpisodeLabel(next);

		expect(label).toBe("S2:E5 - The Long Night");
	});

	test("shows the series and year under the episode label", () => {
		const next = toNextEpisodeInfo({
			type: "next_episode",
			mediaFileId: "server-picked-file",
			seasonNumber: 2,
			episodeNumber: 5,
			episodeTitle: "The Long Night",
			seriesTitle: "Winterfell Chronicles",
			year: 2024,
		});

		const label = next === null ? "no-target" : getNextEpisodeSubLabel(next);

		expect(label).toBe("Winterfell Chronicles (2024)");
	});

	test("labels a movie suggestion with its title and year", () => {
		const next = toNextEpisodeInfo({ type: "new", mediaFileId: "server-picked-file", seriesTitle: "Northern Lights", year: 2019 });

		const label = next === null ? "no-target" : getNextEpisodeLabel(next);

		expect(label).toBe("Northern Lights (2019)");
	});

	test("renders no label when the server sends only a media file id", () => {
		const next = toNextEpisodeInfo({ type: "next_episode", mediaFileId: "server-picked-file" });

		const label = next === null ? "no-target" : getNextEpisodeLabel(next);

		expect(label).toBeNull();
	});

	test("projects the current episode from the episode resource row and its season", () => {
		const current = toCurrentEpisodeInfo({ id: "episode-2", seasonId: "season-2", episodeNumber: 2, title: "Second" }, [
			{ id: "season-1", seasonNumber: 1 },
			{ id: "season-2", seasonNumber: 2 },
		]);

		expect(current).toEqual({ episodeId: "episode-2", seasonNumber: 2, episodeNumber: 2, title: "Second" });
	});

	test("projects an available server neighbour into the next-episode suggestion", () => {
		const next = toNextEpisodeSuggestion(
			{
				episodeId: "episode-3",
				mediaFileId: "file-3",
				title: "Third",
				seasonNumber: 2,
				episodeNumber: 1,
				available: true,
				resumePositionSeconds: null,
			},
			{ seriesTitle: "Winterfell Chronicles", year: 2024 },
		);

		expect(next).toEqual({
			type: "next_episode",
			mediaFileId: "file-3",
			resumePositionSeconds: null,
			seasonNumber: 2,
			episodeNumber: 1,
			episodeTitle: "Third",
			seriesTitle: "Winterfell Chronicles",
			year: 2024,
		});
	});

	test("projects the server neighbour resume point onto the suggestion", () => {
		const next = toNextEpisodeSuggestion({
			episodeId: "episode-3",
			mediaFileId: "file-3",
			title: "Third",
			seasonNumber: 2,
			episodeNumber: 1,
			available: true,
			resumePositionSeconds: 45,
		});

		expect(next?.resumePositionSeconds).toBe(45);
	});

	test("keeps no next-episode target when the server neighbour is unavailable or missing", () => {
		expect(
			toNextEpisodeSuggestion({
				episodeId: "episode-3",
				mediaFileId: "file-3",
				title: "Third",
				seasonNumber: 2,
				episodeNumber: 1,
				available: false,
				resumePositionSeconds: null,
			}),
		).toBeNull();
		expect(
			toNextEpisodeSuggestion({
				episodeId: "episode-3",
				mediaFileId: null,
				title: "Third",
				seasonNumber: 2,
				episodeNumber: 1,
				available: true,
				resumePositionSeconds: null,
			}),
		).toBeNull();
		expect(toNextEpisodeSuggestion(null)).toBeNull();
	});

	test("reads the release year from a wire date prefix only", () => {
		expect(releaseYearOf("2024-03-01")).toBe(2024);
		expect(releaseYearOf("2024")).toBe(2024);
		expect(releaseYearOf("20245-03-01")).toBeUndefined();
		expect(releaseYearOf("202")).toBeUndefined();
		expect(releaseYearOf(null)).toBeUndefined();
	});

	test("the client does not fetch or sort the show to derive the next episode", () => {
		const episodesHook = readFileSync(join(SRC, "client", "hooks", "use-episodes.ts"), "utf8");
		const controller = readFileSync(join(SRC, "pages", "player", "hooks", "use-player-controller.hook.ts"), "utf8");

		expect(episodesHook).not.toContain("useNextEpisode");
		// The drawer's paged episodes query is not a next-episode source: the resolver receives
		// only the server's next neighbour plus collection-mode movie data.
		expect(controller).not.toMatch(RESOLVE_NEXT_EPISODE_WITH_EPISODES);
		expect(controller).not.toContain("useNextEpisode(");
		expect(controller).toContain("toNextEpisodeSuggestion(neighborsQuery.data?.next");
	});
});
