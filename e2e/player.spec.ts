import { expect, test } from "@playwright/test";
import type {
	CreatePlaybackSessionResponse,
	MediaFilePreferences,
	MetadataPlaybackProgressItem,
	StreamHeartbeatResponse,
	TranscodeProgressResponse,
	UpNextResponse,
} from "@reelvault/sdk";

import { EMPTY_PAGE, mockApi, type MockRoute, signedInSession, TEST_PREFERENCES, testAuthProfile, testPermissions } from "./fixtures";
import { createHlsFixture, HLS_FIXTURE_MIME, hlsContentType } from "./hls-fixture";

// One end-to-end playback: the player page under the router, a real hls.js
// loading a generated HLS stream, and a real <video> decoding it. The API is
// mocked; the media pipeline is not.

const PROFILE = testAuthProfile({ id: "profile-1", name: "Main Profile" });
const MEDIA_FILE_ID = "media-file-1";
const METADATA_ID = "metadata-1";
const SESSION_ID = "session-1";
const PLAYER_SEGMENT_PREFIX = `/v1/playback-sessions/${SESSION_ID}/`;

const MEDIA_FILE = {
	id: MEDIA_FILE_ID,
	libraryId: "library-1",
	metadataId: METADATA_ID,
	movieId: "movie-1",
	episodeId: null,
	fileName: "stubbed-movie.mkv",
	formatName: "matroska",
	duration: 6,
	size: 160_000,
	sourceMtimeMs: null,
	bitRate: 250_000,
	source: null,
	edition: null,
	qualityTag: null,
	isDefault: true,
	isEnabled: true,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
	videoStreams: [
		{
			mediaFileId: MEDIA_FILE_ID,
			index: 0,
			codecName: "vp9",
			codecLongName: "VP9",
			profile: null,
			width: 320,
			height: 180,
			pixelFormat: "yuv420p",
			colorTransfer: null,
			colorPrimaries: null,
			colorSpace: null,
			colorRange: null,
			doviProfile: null,
			frameRate: "15",
			bitRate: 200_000,
			language: null,
			title: null,
			isDefault: true,
			isForced: false,
		},
	],
	audioStreams: [
		{
			mediaFileId: MEDIA_FILE_ID,
			index: 0,
			codecName: "opus",
			codecLongName: "Opus",
			channels: 2,
			channelLayout: "stereo",
			sampleRate: 48_000,
			bitRate: 48_000,
			language: "en",
			title: null,
			isDefault: true,
			isForced: false,
			isCommentary: false,
			isVisualImpaired: false,
		},
	],
	subtitles: [],
	audioStreamCount: 1,
	subtitleCount: 0,
	library: { id: "library-1", name: "Movies", type: "movies" },
};

const PLAYBACK_SESSION = {
	operationId: "operation-1",
	mode: "direct-stream",
	sessionId: SESSION_ID,
	reasons: { video: { code: "direct" }, audio: { code: "direct" } },
	audioStreamIndex: 0,
	subtitleLanguage: null,
	subtitlesEnabled: false,
	forcedSubtitlesOnly: false,
	subtitleId: null,
	subtitleStreamIndex: null,
	subtitleType: null,
	heartbeatIntervalMs: 10_000,
	queue: { position: 1, total: 1 },
	segmentModes: { intro: "auto", credits: "auto", recap: "auto", preview: "auto", chapter: "auto", highlight: "auto" },
	chapters: [],
	subtitleDelayMs: 0,
	hdrStatus: "direct",
} satisfies CreatePlaybackSessionResponse;

const NO_PROGRESS: MetadataPlaybackProgressItem = {
	completedEpisodes: 0,
	totalEpisodes: 0,
	status: "unwatched",
	progress: null,
	fileProgress: {},
};

const TRANSCODE_PROGRESS: TranscodeProgressResponse = {
	sessionId: SESSION_ID,
	mediaFileId: MEDIA_FILE_ID,
	state: "completed",
	active: false,
	segmentDuration: 2,
	segments: 3,
	transcodedSeconds: 6,
	transcodedUntil: 6,
	duration: 6,
	remainingSeconds: 0,
	progressPercent: 100,
	ranges: [],
};

const HEARTBEAT: StreamHeartbeatResponse = {
	status: "ok",
	sessionId: SESSION_ID,
	timestamp: "2026-01-01T00:00:00.000Z",
	state: "active",
	generation: 0,
};

const MEDIA_FILE_PREFERENCES: MediaFilePreferences = {
	mediaFileId: MEDIA_FILE_ID,
	subtitleDelayMs: 0,
	audioLanguage: null,
	subtitleLanguage: null,
};

const NO_UP_NEXT: UpNextResponse = { data: [] };

test("plays a generated HLS stream through hls.js", async ({ page, browserName }) => {
	// The fixture is VP9+Opus in fMP4. Without this gate an undecodable codec fails
	// deep in hls.js with a generic media error; skip with the reason instead.
	const canDecode = await page.evaluate(
		(mime) => typeof MediaSource !== "undefined" && MediaSource.isTypeSupported(mime),
		HLS_FIXTURE_MIME,
	);
	test.skip(!canDecode, `${browserName} cannot decode the VP9+Opus HLS fixture (${HLS_FIXTURE_MIME})`);

	const hls = createHlsFixture();

	const routes: Record<string, MockRoute> = {
		"/v1/me": { body: signedInSession(PROFILE) },
		"/v1/me/permissions": { body: testPermissions({ capabilities: { trickplay: true, downloads: true, cast: false, discovery: true } }) },
		[`/v1/me/profiles/${PROFILE.id}/preferences`]: { body: TEST_PREFERENCES },
		[`/v1/media-files/${MEDIA_FILE_ID}`]: { body: MEDIA_FILE },
		[`/v1/media-files/${MEDIA_FILE_ID}/markers`]: { body: [] },
		[`/v1/media-files/${MEDIA_FILE_ID}/chapters`]: { body: [] },
		[`/v1/me/media-files/${MEDIA_FILE_ID}/preferences`]: { body: MEDIA_FILE_PREFERENCES },
		[`/v1/me/series/${METADATA_ID}/up-next`]: { body: NO_UP_NEXT },
		[`/v1/metadata/${METADATA_ID}`]: { body: { id: METADATA_ID, title: "Stubbed Movie", releaseDate: "2024-01-01" } },
		"/v1/me/playback-progress": { body: NO_PROGRESS },
		"/v1/subtitles": { body: EMPTY_PAGE },
		"/v1/playback-sessions": { body: PLAYBACK_SESSION },
		[`${PLAYER_SEGMENT_PREFIX}heartbeat`]: { body: HEARTBEAT },
		[`${PLAYER_SEGMENT_PREFIX}transcode-progress`]: { body: TRANSCODE_PROGRESS },
		[`${PLAYER_SEGMENT_PREFIX}playlist`]: { body: hls.playlist, contentType: "application/vnd.apple.mpegurl" },
	};
	for (const [name, bytes] of hls.files) {
		if (name === "index.m3u8") continue;
		routes[`${PLAYER_SEGMENT_PREFIX}${name}`] = { body: bytes, contentType: hlsContentType(name) };
	}

	const log = await mockApi(page, { routes });

	await page.goto(`/player/${MEDIA_FILE_ID}`);

	const video = page.locator("video");
	await expect(video).toBeVisible();

	// Chromium may refuse unmuted autoplay; the toggle is a real user gesture.
	await page.waitForTimeout(3_000);
	if (await video.evaluate((element: HTMLVideoElement) => element.paused)) {
		await page.getByRole("button", { name: "Play", exact: true }).click();
	}

	// The stream really decodes: the playhead advances on its own.
	await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime), { timeout: 20_000 }).toBeGreaterThan(0.5);
	expect(await video.evaluate((element: HTMLVideoElement) => element.paused)).toBe(false);

	// Every request the player made had a mock: no silent gaps in the fixture.
	expect(log.unhandled).toEqual([]);
});
