import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";

import type { PlaybackItemStatus, PlaybackProgressItem } from "@reelvault/sdk";
import { QueryClient } from "@tanstack/react-query";

import {
	playerChaptersQueryOptions,
	playerEpisodeQueryOptions,
	playerMarkersQueryOptions,
	playerMediaFileQueryOptions,
	playerMetadataQueryOptions,
	playerProgressQueryOptions,
	playerSubtitlesQueryOptions,
	selectFileResumePositionSeconds,
} from "@/client/hooks/use-player-queries";
import { playbackMediaFileFields, playbackMetadataFields, playerEpisodeFields } from "@/client/utils/fields";
import { episodeKeys, mediaKeys, mePlaybackKeys, metadataKeys, playbackSessionKeys, subtitleKeys } from "@/client/utils/query-keys";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The player resource reads carry the exact server contract each section maps
 * to; the removed composite view key must not come back.
 */

interface Call {
	method: string;
	args: unknown[];
}
const calls: Call[] = [];
const progressItem = { mediaFileId: "file-1", position: 30, duration: 120, completed: false, updatedAt: "2026-01-01T00:00:00.000Z" };

await mockClientResource({
	media: {
		get: (id: string, query: unknown) => {
			calls.push({ method: "media.get", args: [id, query] });

			return Promise.resolve({
				id,
				metadataId: "meta-1",
				episodeId: null,
				duration: 120,
				audioStreams: [],
				videoStreams: [],
			});
		},
		listMarkersForMediaFile: (id: string) => {
			calls.push({ method: "media.listMarkersForMediaFile", args: [id] });

			return Promise.resolve([]);
		},
		listChapters: (id: string) => {
			calls.push({ method: "media.listChapters", args: [id] });

			return Promise.resolve([]);
		},
	},
	metadata: {
		get: (id: string, query: unknown) => {
			calls.push({ method: "metadata.get", args: [id, query] });

			return Promise.resolve({ title: "Film", releaseDate: "2020-01-01" });
		},
	},
	me: {
		getPlaybackProgress: (query: unknown) => {
			calls.push({ method: "me.getPlaybackProgress", args: [query] });

			return Promise.resolve({
				status: "in_progress",
				progress: progressItem,
				completedEpisodes: 0,
				totalEpisodes: 0,
				episodes: {},
				fileProgress: { "file-1": { status: "in_progress", progress: progressItem, resumePositionSeconds: 45 } },
			});
		},
	},
	episodes: {
		get: (id: string, query: unknown) => {
			calls.push({ method: "episodes.get", args: [id, query] });

			return Promise.resolve({ id, seasonId: "season-1", episodeNumber: 1, title: "Pilot", mediaFiles: [] });
		},
	},
	subtitles: {
		list: (query: { mediaFileId?: string; page?: number; limit?: number }) => {
			calls.push({ method: "subtitles.list", args: [query] });

			return Promise.resolve({
				data: [{ id: `sub-${query.page ?? 1}` }],
				page: query.page ?? 1,
				limit: query.limit ?? 100,
				total: 2,
				totalPages: 2,
				hasMore: (query.page ?? 1) < 2,
			});
		},
	},
});

function client(): QueryClient {
	return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

beforeEach(() => {
	calls.length = 0;
});

afterAll(() => {
	mock.restore();
});

describe("player query keys", () => {
	test("new player resource keys stay in their domains and distinct shapes", () => {
		expect(mediaKeys.playback("file-1")).toEqual(["media-files", "file-1", "playback"]);
		expect(mediaKeys.markers("file-1")).toEqual(["media-files", "file-1", "markers"]);
		expect(mediaKeys.chapters("file-1")).toEqual(["media-files", "file-1", "chapters"]);
		expect(metadataKeys.player("meta-1")).toEqual(["metadata", "player", "meta-1"]);
		expect(episodeKeys.byId("ep-1")).toEqual(["episodes", "by-id", "ep-1"]);
		expect(subtitleKeys.byMediaFile("file-1")).toEqual(["subtitles", "media-file", "file-1"]);
		expect(mePlaybackKeys.fileProgress("meta-1")).toEqual(["me", "playback", "progress", "file-progress", "meta-1"]);
		// Progress invalidations target the progressAll prefix, so the fileProgress shape refreshes too.
		expect(mePlaybackKeys.fileProgress("meta-1").slice(0, mePlaybackKeys.progressAll().length)).toEqual([...mePlaybackKeys.progressAll()]);
		expect("playbackView" in playbackSessionKeys).toBe(false);
	});
});

describe("player start-blocking query functions", () => {
	test("media file read requests only the player core + streams", async () => {
		const data = await client().query(playerMediaFileQueryOptions("file-1"));

		expect(calls).toEqual([{ method: "media.get", args: ["file-1", { fields: playbackMediaFileFields, include: ["streams"] }] }]);
		expect(playbackMediaFileFields).toContain("metadataId");
		expect(playbackMediaFileFields).toContain("duration");
		expect(playbackMediaFileFields).toContain("audioStreams");
		expect(playbackMediaFileFields).toContain("videoStreams");
		// Subtitles are a background read, not part of the start-blocking projection.
		expect(playbackMediaFileFields).not.toContain("subtitles");
		expect(data.audioStreams).toEqual([]);
		expect(data.videoStreams).toEqual([]);
	});

	test("title context read projects only the header title and release year", async () => {
		await client().query(playerMetadataQueryOptions("meta-1"));

		expect(calls).toEqual([{ method: "metadata.get", args: ["meta-1", { fields: playbackMetadataFields }] }]);
		expect(playbackMetadataFields).toBe("title,releaseDate");
	});

	test("progress read asks for the fileProgress fragment of the title aggregate", async () => {
		const data = await client().query(playerProgressQueryOptions("meta-1"));

		expect(calls).toEqual([{ method: "me.getPlaybackProgress", args: [{ metadataId: "meta-1", include: ["fileProgress"] }] }]);
		expect(selectFileResumePositionSeconds(data, "file-1", 120)).toBe(45);
		expect(selectFileResumePositionSeconds(data, "file-missing", 120)).toBeNull();
		expect(selectFileResumePositionSeconds(undefined, "file-1", 120)).toBeNull();
	});
});

function fileStatus(entry: PlaybackItemStatus) {
	return { fileProgress: { "file-1": entry } };
}

function savedProgress(overrides: Partial<PlaybackProgressItem> = {}): PlaybackProgressItem {
	return {
		mediaFileId: "file-1",
		position: 30.9,
		duration: 120,
		completed: false,
		updatedAt: "2026-01-01T00:00:00.000Z",
		...overrides,
	};
}

describe("file resume position", () => {
	test("the server resume value wins over the raw saved position", () => {
		expect(
			selectFileResumePositionSeconds(
				fileStatus({ status: "in_progress", progress: savedProgress(), resumePositionSeconds: 45 }),
				"file-1",
				120,
			),
		).toBe(45);
	});

	test("a server resume saved against a different runtime is refused", () => {
		expect(
			selectFileResumePositionSeconds(
				fileStatus({ status: "in_progress", progress: savedProgress({ duration: 1800 }), resumePositionSeconds: 45 }),
				"file-1",
				120,
			),
		).toBeNull();
	});

	test("a server null resume starts from the beginning even with a saved position", () => {
		expect(
			selectFileResumePositionSeconds(
				fileStatus({ status: "in_progress", progress: savedProgress(), resumePositionSeconds: null }),
				"file-1",
				120,
			),
		).toBeNull();
	});

	test("an absent server value does not resume mid-progress", () => {
		// D-14: absent means the server has not resolved a resume target (a 1.7
		// server always resolves one), so playback starts from the beginning;
		// the raw saved position is never re-derived.
		expect(
			selectFileResumePositionSeconds(
				fileStatus({ status: "in_progress", progress: savedProgress({ position: 42, duration: 120 }) }),
				"file-1",
				120,
			),
		).toBeNull();
	});

	test("an absent server value never resumes regardless of the raw saved progress", () => {
		expect(
			selectFileResumePositionSeconds(fileStatus({ status: "in_progress", progress: savedProgress({ duration: 1800 }) }), "file-1", 120),
		).toBeNull();
		expect(
			selectFileResumePositionSeconds(fileStatus({ status: "watched", progress: savedProgress({ completed: true }) }), "file-1", 120),
		).toBeNull();
		expect(
			selectFileResumePositionSeconds(fileStatus({ status: "unwatched", progress: savedProgress({ position: 0 }) }), "file-1", 120),
		).toBeNull();
		expect(
			selectFileResumePositionSeconds(fileStatus({ status: "in_progress", progress: savedProgress() }), "file-1", undefined),
		).toBeNull();
	});

	test("the shared duration rule covers both ±2s boundaries and unknown durations for a server resume", () => {
		// Lower boundary of the SDK progressDurationFits rule (±2s) still fits.
		expect(
			selectFileResumePositionSeconds(
				fileStatus({ status: "in_progress", progress: savedProgress({ duration: 118 }), resumePositionSeconds: 45 }),
				"file-1",
				120,
			),
		).toBe(45);
		// One second past the upper boundary no longer fits.
		expect(
			selectFileResumePositionSeconds(
				fileStatus({ status: "in_progress", progress: savedProgress({ duration: 123 }), resumePositionSeconds: 45 }),
				"file-1",
				120,
			),
		).toBeNull();
		// Unknown durations (zero saved / null or undefined opened) cannot rule a record out.
		expect(
			selectFileResumePositionSeconds(
				fileStatus({ status: "in_progress", progress: savedProgress({ duration: 0 }), resumePositionSeconds: 45 }),
				"file-1",
				120,
			),
		).toBe(45);
		expect(
			selectFileResumePositionSeconds(
				fileStatus({ status: "in_progress", progress: savedProgress(), resumePositionSeconds: 45 }),
				"file-1",
				null,
			),
		).toBe(45);
		expect(
			selectFileResumePositionSeconds(
				fileStatus({ status: "in_progress", progress: savedProgress(), resumePositionSeconds: 45 }),
				"file-1",
				undefined,
			),
		).toBe(45);
		// A numeric server resume without saved progress is not refused by the duration guard.
		expect(
			selectFileResumePositionSeconds(fileStatus({ status: "in_progress", progress: null, resumePositionSeconds: 45 }), "file-1", 120),
		).toBe(45);
	});
});

describe("player background query functions", () => {
	test("episode context projects only the four fields the player reads and omits media files", async () => {
		await client().query(playerEpisodeQueryOptions("ep-1"));

		expect(calls).toEqual([{ method: "episodes.get", args: ["ep-1", { fields: playerEpisodeFields }] }]);
		expect(playerEpisodeFields).toBe("id,seasonId,episodeNumber,title");
	});

	test("markers and chapters read their dedicated media-file resources", async () => {
		const queryClient = client();
		await queryClient.query(playerMarkersQueryOptions("file-1"));
		await queryClient.query(playerChaptersQueryOptions("file-1"));

		expect(calls).toEqual([
			{ method: "media.listMarkersForMediaFile", args: ["file-1"] },
			{ method: "media.listChapters", args: ["file-1"] },
		]);
	});

	test("subtitle tracks read every page of one media file", async () => {
		const data = await client().query(playerSubtitlesQueryOptions("file-1"));

		expect(data.map((subtitle) => subtitle.id)).toEqual(["sub-1", "sub-2"]);
		expect(calls).toEqual([
			{ method: "subtitles.list", args: [{ mediaFileId: "file-1", page: 1, limit: 100 }] },
			{ method: "subtitles.list", args: [{ mediaFileId: "file-1", page: 2, limit: 100 }] },
		]);
	});
});
