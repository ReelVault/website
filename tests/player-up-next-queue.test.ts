import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { UP_NEXT_LIMIT } from "@/client/episode-navigation-types";
import { episodeKeys } from "@/client/utils/query-keys";
import { isNextEpisodeOverlayVisible } from "@/pages/player/utils/player-next-episode";
import { upNextReasonLabel } from "@/pages/player/utils/player-up-next";
import { formatEpisodeLabel, playableMediaFileId, resumePlaySearch } from "@/utils/episode-play-navigation";

const SRC = join(import.meta.dir, "..", "src");
const LOCAL_REORDERING = /\.toSorted\(|\.sort\(|\.slice\(/;

describe("up-next queue", () => {
	test("the browser asks the server for the full 3–5 window", () => {
		expect(UP_NEXT_LIMIT).toBe(5);
	});

	test("up-next keys separate titles and limits under the episodes prefix", () => {
		expect(episodeKeys.upNext("show-1", 5)).toEqual(["episodes", "up-next", "show-1", 5]);
		expect(episodeKeys.upNextAll("show-1")).toEqual(["episodes", "up-next", "show-1"]);
		expect(episodeKeys.upNext("show-1", 3)).toEqual(["episodes", "up-next", "show-1", 3]);
	});

	test("a server resume point is handed to the player as-is", () => {
		expect(resumePlaySearch(90)).toEqual({ resume: 90 });
		expect(resumePlaySearch(null)).toEqual({});
		expect(resumePlaySearch(0)).toEqual({});
	});

	test("unavailable rows never become play targets", () => {
		expect(playableMediaFileId({ mediaFileId: "file-2", available: true, resumePositionSeconds: 12 })).toBe("file-2");
		expect(playableMediaFileId({ mediaFileId: "file-2", available: false, resumePositionSeconds: 12 })).toBeNull();
		expect(playableMediaFileId({ mediaFileId: null, available: true, resumePositionSeconds: null })).toBeNull();
	});

	test("labels use the server season, episode and title", () => {
		expect(formatEpisodeLabel({ seasonNumber: 2, episodeNumber: 5, title: "The Long Night" })).toBe("S2:E5 - The Long Night");
		expect(formatEpisodeLabel({ seasonNumber: 1, episodeNumber: 2, title: null })).toBe("S1:E2");
	});

	test("every server reason has its own label", () => {
		expect(upNextReasonLabel("resume")).toBe("Resume");
		expect(upNextReasonLabel("unwatched")).toBe("Unwatched");
		expect(upNextReasonLabel("next_episode")).toBe("Next episode");
		expect(upNextReasonLabel("rewatch")).toBe("Rewatch");
	});

	test("the queue can open the overlay without a smart-play suggestion", () => {
		const visible = isNextEpisodeOverlayVisible({
			nextEpisode: null,
			hasUpNext: true,
			canPlay: true,
			playerError: false,
			isDismissed: false,
			shouldShow: true,
		});

		expect(visible).toBe(true);
	});

	test("the overlay renders server order without slicing or sorting locally", () => {
		const overlay = readFileSync(join(SRC, "pages", "player", "components", "player-next-episode-overlay.tsx"), "utf8");

		expect(overlay).toContain("upNext.map((episode) =>");
		expect(overlay).not.toMatch(LOCAL_REORDERING);
	});
});
