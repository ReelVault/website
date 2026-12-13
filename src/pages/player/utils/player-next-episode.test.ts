import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	getNextEpisodeLabel,
	getNextEpisodeSubLabel,
	isNextEpisodeOverlayVisible,
	isNextEpisodeOverlayWindowOpen,
	toCurrentEpisodeInfo,
	toNextEpisodeInfo,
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

	test("projects the current episode from the view row and its season", () => {
		const current = toCurrentEpisodeInfo({ id: "episode-2", seasonId: "season-2", episodeNumber: 2, title: "Second" }, [
			{ id: "season-1", seasonNumber: 1 },
			{ id: "season-2", seasonNumber: 2 },
		]);

		expect(current).toEqual({ episodeId: "episode-2", seasonNumber: 2, episodeNumber: 2, title: "Second" });
	});

	test("the client does not fetch or sort the show to derive the next episode", () => {
		const episodesHook = readFileSync(join(SRC, "client", "hooks", "use-episodes.ts"), "utf8");
		const controller = readFileSync(join(SRC, "pages", "player", "hooks", "use-player-controller.hook.ts"), "utf8");

		expect(episodesHook).not.toContain("useNextEpisode");
		// The drawer's paged episodes query is not a next-episode source: the resolver receives
		// only the server's next episode plus collection-mode movie data.
		expect(controller).not.toMatch(RESOLVE_NEXT_EPISODE_WITH_EPISODES);
		expect(controller).not.toContain("useNextEpisode(");
		expect(controller).toContain("toNextEpisodeInfo(viewQuery.data?.nextEpisode)");
	});
});
