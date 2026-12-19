import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface HlsFixture {
	/** Every generated file by name (playlist, init segment, media segments). */
	files: Map<string, Buffer>;
	playlist: string;
}

/**
 * The MSE type of the generated stream (VP9 profile 0 + Opus in fMP4). Specs
 * check `MediaSource.isTypeSupported` with it first: a browser that cannot
 * decode the fixture should skip with this reason, not fail deep inside hls.js.
 */
export const HLS_FIXTURE_MIME = 'video/mp4; codecs="vp09.00.10.08,opus"';

const CONTENT_TYPES: Record<string, string> = {
	m3u8: "application/vnd.apple.mpegurl",
	m4s: "video/iso.segment",
	mp4: "video/mp4",
};

/** Content type for one generated file; the manifest is separate from the media bytes. */
export function hlsContentType(name: string): string {
	return CONTENT_TYPES[name.slice(name.lastIndexOf(".") + 1)] ?? "application/octet-stream";
}

/**
 * Generates a tiny HLS stream with ffmpeg: VP9 video + Opus audio in fMP4, the
 * codecs Playwright's Chromium decodes without the proprietary H.264/AAC
 * build. Nothing is committed to the repo; the fixture lives for one test.
 */
export function createHlsFixture(): HlsFixture {
	const directory = mkdtempSync(join(tmpdir(), "reelvault-hls-"));

	try {
		execFileSync(
			"ffmpeg",
			[
				"-hide_banner",
				"-loglevel",
				"error",
				"-f",
				"lavfi",
				"-i",
				"testsrc2=size=320x180:rate=15",
				"-f",
				"lavfi",
				"-i",
				"sine=frequency=440:sample_rate=48000",
				"-t",
				"6",
				"-c:v",
				"libvpx-vp9",
				"-b:v",
				"200k",
				"-g",
				"30",
				"-keyint_min",
				"30",
				"-c:a",
				"libopus",
				"-b:a",
				"48k",
				"-f",
				"hls",
				"-hls_time",
				"2",
				"-hls_playlist_type",
				"vod",
				"-hls_segment_type",
				"fmp4",
				"-hls_fmp4_init_filename",
				"init.mp4",
				"-hls_segment_filename",
				"seg%d.m4s",
				"index.m3u8",
			],
			{ cwd: directory, stdio: "pipe" },
		);

		const files = new Map<string, Buffer>();
		for (const name of readdirSync(directory)) files.set(name, readFileSync(join(directory, name)));

		const playlist = files.get("index.m3u8")?.toString("utf8");
		if (!playlist) throw new Error("ffmpeg produced no playlist");

		return { files, playlist };
	} finally {
		rmSync(directory, { force: true, recursive: true });
	}
}
