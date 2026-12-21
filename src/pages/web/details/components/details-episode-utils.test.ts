import { describe, expect, test } from "bun:test";

import type { EpisodeWithRelations } from "@reelvault/sdk/common";

import {
	getDefaultEpisodeFileId,
	lastWatchedEpisodeIndex,
	seasonWatchedProgress,
	seasonWatchedProgressFromServer,
} from "@/pages/web/details/components/details-episode-utils";

type Episode = EpisodeWithRelations;

function file(id: string) {
	const createdAt = "2026-01-01T00:00:00.000Z";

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
	const createdAt = "2026-01-01T00:00:00.000Z";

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

	test("the server preferred file wins over the default flag, and an explicit null targets no file", () => {
		const withPreferred = { ...episode("e9", 9, true), preferredMediaFileId: "file-9b", mediaFiles: [file("file-9a"), file("file-9b")] };
		const withNull = { ...episode("e10", 10, true), preferredMediaFileId: null };

		expect(getDefaultEpisodeFileId(withPreferred)).toBe("file-9b");
		expect(getDefaultEpisodeFileId(withNull)).toBeUndefined();
	});
});

describe("watched season progress", () => {
	const episodes = [episode("w1", 1, true), episode("w2", 2, true), episode("w3", 3, true)];

	test("counts watched episode files from server progress only", () => {
		const progress = seasonWatchedProgress(episodes, {
			episodes: { w1: { status: "watched" }, w2: { status: "watched" }, w3: { status: "watched" } },
			fileProgress: {
				"file-1": { status: "watched" },
				"file-2": { status: "watched" },
				"file-3": { status: "unwatched" },
			},
		});

		expect(progress).toEqual({ watched: 2, total: 3, complete: false, inProgress: false });
	});

	test("a fully watched season is complete; a partial file is in progress", () => {
		expect(
			seasonWatchedProgress(episodes, {
				fileProgress: {
					"file-1": { status: "watched" },
					"file-2": { status: "watched" },
					"file-3": { status: "in_progress", progress: { position: 30, duration: 600 } },
				},
			}),
		).toEqual({ watched: 2, total: 3, complete: false, inProgress: true });
		expect(
			seasonWatchedProgress(episodes, {
				fileProgress: {
					"file-1": { status: "watched" },
					"file-2": { status: "watched" },
					"file-3": { status: "watched" },
				},
			}),
		).toEqual({ watched: 3, total: 3, complete: true, inProgress: false });
	});

	test("an episode without media files cannot be inferred from episode status alone", () => {
		const progress = seasonWatchedProgress([episode("no-file", 1), episode("w1", 2, true)], {
			episodes: { "no-file": { status: "watched" } },
			fileProgress: { "file-2": { status: "watched" } },
		});

		expect(progress).toEqual({ watched: 1, total: 2, complete: false, inProgress: false });
	});
});

describe("server season progress", () => {
	test("maps the server counts to the watched-status shape", () => {
		expect(seasonWatchedProgressFromServer({ watchedCount: 1, totalCount: 2, percent: 50 })).toEqual({
			watched: 1,
			total: 2,
			complete: false,
			inProgress: false,
		});
		expect(seasonWatchedProgressFromServer({ watchedCount: 2, totalCount: 2, percent: 100 })).toEqual({
			watched: 2,
			total: 2,
			complete: true,
			inProgress: false,
		});
	});

	test("an empty season is not complete, and absent progress renders the empty previous state", () => {
		expect(seasonWatchedProgressFromServer({ watchedCount: 0, totalCount: 0, percent: null })).toEqual({
			watched: 0,
			total: 0,
			complete: false,
			inProgress: false,
		});
		expect(seasonWatchedProgressFromServer(undefined)).toEqual({ watched: 0, total: 0, complete: false, inProgress: false });
	});
});
