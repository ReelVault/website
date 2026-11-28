import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	getNextEpisodeLabel,
	isNextEpisodeOverlayVisible,
	toCurrentEpisodeInfo,
	toNextEpisodeInfo,
} from "../src/pages/player/utils/player-next-episode";

const SRC = join(import.meta.dir, "..", "src");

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

	test("renders no episode label when the server sends only a media file id", () => {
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
		expect(episodesHook).not.toContain("episodeKeys.byMetadata(metadataId");
		expect(controller).not.toContain("useNextEpisode(");
		expect(controller).toContain("toNextEpisodeInfo(viewQuery.data?.nextEpisode)");
	});
});
