import { describe, expect, test } from "bun:test";
import type { SeasonWithEpisodes } from "@reelvault/sdk/common";
import { getDefaultEpisodeFileId, lastWatchedEpisodeIndex } from "@/pages/web/details/components/details-episode-utils";

type Episode = SeasonWithEpisodes["episodes"][number];

function file(id: string) {
	const createdAt = new Date("2026-01-01T00:00:00.000Z");

	return {
		id,
		bitRate: null,
		createdAt,
		duration: 600,
		edition: null,
		episodeId: null,
		fileName: `${id}.mkv`,
		filePath: `/media/${id}.mkv`,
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
	};
}

function episode(id: string, episodeNumber: number, withFile = false): Episode {
	const createdAt = new Date("2026-01-01T00:00:00.000Z");

	return {
		id,
		seasonId: "season-1",
		episodeNumber,
		absoluteNumber: null,
		episodeType: "regular",
		title: `Episode ${episodeNumber}`,
		overview: null,
		airDate: null,
		imageId: null,
		stableKey: `episode:${id}`,
		createdAt,
		updatedAt: createdAt,
		mediaFiles: withFile ? [file(`file-${episodeNumber}`)] : [],
	};
}

describe("season up to here boundary", () => {
	const episodes = [episode("e1", 1), episode("e2", 2), episode("e3", 3), episode("e4", 4)];

	test("uses the last watched or in-progress episode, not the newest status in the list", () => {
		expect(
			lastWatchedEpisodeIndex(episodes, {
				episodes: {
					e1: { status: "watched" },
					e2: { status: "watched" },
					e3: { status: "in_progress", progress: { position: 120, duration: 600 } },
					e4: { status: "unwatched" },
				},
			}),
		).toBe(2);
	});

	test("a later watched episode moves the boundary forward", () => {
		expect(lastWatchedEpisodeIndex(episodes, { episodes: { e4: { status: "watched" } } })).toBe(3);
	});

	test("saved progress alone also marks the boundary", () => {
		expect(lastWatchedEpisodeIndex(episodes, { episodes: { e2: { progress: { position: 30, duration: 100 } } } })).toBe(1);
	});

	test("no progress in this season leaves no boundary", () => {
		expect(lastWatchedEpisodeIndex(episodes, { episodes: { other: { status: "watched" } } })).toBe(-1);
		expect(lastWatchedEpisodeIndex(episodes)).toBe(-1);
	});

	test("the default file of an episode is the one the action targets", () => {
		expect(getDefaultEpisodeFileId(episode("e7", 7, true))).toBe("file-7");
		expect(getDefaultEpisodeFileId(episode("e8", 8))).toBeUndefined();
	});
});
