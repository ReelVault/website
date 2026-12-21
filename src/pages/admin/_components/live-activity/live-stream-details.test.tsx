import { afterEach, describe, expect, test } from "bun:test";

import type { AdminLiveStreamItem } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { LiveStreamDetailsClient } from "./live-stream-details-client";
import { LiveStreamDetailsSource } from "./live-stream-details-source";

/** Stream details format numbers and dates with the interface locale, never the browser's. */

ensureDom();
overwriteGetLocale(() => "pl");

const { cleanup, render } = await import("@testing-library/react");

afterEach(cleanup);
registerDomSuite();

const stream: AdminLiveStreamItem = {
	sessionId: "session-1",
	profileId: "profile-1",
	profileName: "Ada",
	profileAvatar: null,
	userId: "user-1",
	userName: "ada",
	userEmail: "ada@example.com",
	mediaFileId: "file-1",
	metadataId: "meta-1",
	title: "Pilot",
	type: "movie",
	releaseYear: 2024,
	seasonNumber: null,
	episodeNumber: null,
	episodeTitle: null,
	posterUrl: null,
	posterUpdatedAt: null,
	backdropUrl: null,
	currentTime: 12,
	duration: 5400,
	progressPercent: 0.2,
	mode: "direct-stream",
	videoTranscode: false,
	audioTranscode: false,
	videoEncoder: "",
	audioEncoder: "",
	hwaccel: "none",
	transcodeReasons: null,
	videoCodec: "hevc",
	videoProfile: null,
	width: 3840,
	height: 2160,
	frameRate: null,
	pixelFormat: null,
	bitrateKbps: 12_345,
	targetVideoBitrateKbps: null,
	audioStreamIndex: 0,
	audioCodec: "eac3",
	audioChannels: 2,
	audioChannelLayout: null,
	audioLanguage: null,
	audioTitle: null,
	processId: null,
	bufferedSeconds: null,
	bufferedUntil: null,
	bufferState: "pending",
	encodePositionSeconds: null,
	encodePercent: null,
	encodeSpeed: null,
	clientName: "Web",
	browser: "Firefox",
	os: "Linux",
	ipAddress: "192.0.2.10",
	startedAt: "2026-12-13T14:30:00.000Z",
	lastActivityAt: "2026-12-13T14:31:00.000Z",
};

const POLISH_GROUPED_BITRATE = /12[\s ]345 kbps/;
const NON_POLISH_DATE = /Dec \d+|13\/12\/2026/;
const CLOCK_TIME = /\d{1,2}:\d{2}/;

describe("live stream details locale formatting", () => {
	test("the source bitrate groups thousands the Polish way", () => {
		const view = render(<LiveStreamDetailsSource stream={stream} formattedDuration="1:30:00" />);

		expect(view.container.textContent).toMatch(POLISH_GROUPED_BITRATE);
		expect(view.container.textContent).not.toContain("12,345 kbps");
	});

	test("the session start renders as a Polish date and time", () => {
		const view = render(<LiveStreamDetailsClient stream={stream} />);

		expect(view.container.textContent).toContain("2026");
		expect(view.container.textContent).not.toMatch(NON_POLISH_DATE);
		expect(view.container.textContent).toMatch(CLOCK_TIME);
	});
});
