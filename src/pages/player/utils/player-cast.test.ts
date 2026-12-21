import { describe, expect, test } from "bun:test";

import {
	buildCastLoadSpec,
	CAST_CONTENT_TYPE,
	isCastDeviceAvailable,
	isCastEnabled,
	toPlaylistTime,
} from "@/pages/player/utils/player-cast";

describe("cast availability", () => {
	test("casting needs the server capability and a secure context", () => {
		expect(isCastEnabled(true, true)).toBe(true);
		expect(isCastEnabled(true, false)).toBe(false);
		expect(isCastEnabled(false, true)).toBe(false);
		// An older server omits the flag: treat it as off, not as an error.
		expect(isCastEnabled(undefined, true)).toBe(false);
	});

	test("a device is reachable once the sender reports any state but no devices", () => {
		expect(isCastDeviceAvailable(null)).toBe(false);
		expect(isCastDeviceAvailable("NO_DEVICES_AVAILABLE")).toBe(false);
		expect(isCastDeviceAvailable("NOT_CONNECTED")).toBe(true);
		expect(isCastDeviceAvailable("CONNECTING")).toBe(true);
		expect(isCastDeviceAvailable("CONNECTED")).toBe(true);
	});
});

describe("cast load spec", () => {
	test("describes the server's HLS fMP4 stream for a Default Media Receiver", () => {
		const spec = buildCastLoadSpec({
			contentUrl: "https://home.example:3030/v1/playback-sessions/cast/stream.m3u8",
			title: "Dune",
			startTime: 754.25,
		});

		expect(spec).toEqual({
			contentUrl: "https://home.example:3030/v1/playback-sessions/cast/stream.m3u8",
			contentType: "application/x-mpegURL",
			streamType: "BUFFERED",
			hlsSegmentFormat: "FMP4",
			hlsVideoSegmentFormat: "FMP4",
			title: "Dune",
			currentTime: 754.25,
			autoplay: true,
		});
		expect(CAST_CONTENT_TYPE).toBe(spec.contentType);
	});

	test("starts the receiver at the start of the stream for an impossible start time", () => {
		expect(buildCastLoadSpec({ contentUrl: "u", title: "t", startTime: -3 }).currentTime).toBe(0);
		expect(buildCastLoadSpec({ contentUrl: "u", title: "t", startTime: Number.NaN }).currentTime).toBe(0);
		expect(buildCastLoadSpec({ contentUrl: "u", title: "t", startTime: Number.POSITIVE_INFINITY }).currentTime).toBe(0);
	});
});

describe("cast playlist time", () => {
	test("maps the absolute playhead onto the playlist timeline", () => {
		expect(toPlaylistTime(1200, 1000)).toBe(200);
		expect(toPlaylistTime(1000, 1000)).toBe(0);
	});

	test("never maps before the stream start", () => {
		expect(toPlaylistTime(990, 1000)).toBe(0);
	});
});
