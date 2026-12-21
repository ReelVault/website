import { describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { type DetailsMediaTechnical, getMediaSpecBadges, getMediaSpecBitrates } from "@/utils/details-media-badges";

// Bitrates format through the locale-aware number formatter; pin English so
// the "25.0 Mbps" expectation does not follow the shell locale.
overwriteGetLocale(() => "en");

const video = (overrides: Partial<NonNullable<DetailsMediaTechnical["videoStreams"]>[number]> = {}) => ({
	mediaFileId: "file-1",
	index: 0,
	codecName: "hevc",
	codecLongName: null,
	profile: null,
	width: 1920,
	height: 1080,
	pixelFormat: null,
	colorTransfer: null,
	colorPrimaries: null,
	colorSpace: null,
	doviProfile: null,
	frameRate: null,
	bitRate: null,
	language: null,
	title: null,
	isDefault: true,
	isForced: false,
	...overrides,
});

const audio = (overrides: Partial<NonNullable<DetailsMediaTechnical["audioStreams"]>[number]> = {}) => ({
	mediaFileId: "file-1",
	index: 1,
	codecName: "aac",
	codecLongName: null,
	channels: 2,
	channelLayout: null,
	sampleRate: null,
	bitRate: null,
	language: null,
	title: null,
	isDefault: true,
	isForced: false,
	isCommentary: false,
	...overrides,
});

describe("details media specification badges", () => {
	test("uses the literal HDR markers from the video stream", () => {
		expect(getMediaSpecBadges({ videoStreams: [video({ colorTransfer: "smpte2084" })] })).toContainEqual({
			id: "hdr10",
			label: "HDR10",
		});
		expect(getMediaSpecBadges({ videoStreams: [video({ colorTransfer: "arib-std-b67" })] })).toContainEqual({
			id: "hlg",
			label: "HLG",
		});
		expect(getMediaSpecBadges({ videoStreams: [video({ doviProfile: 8 })] })).toContainEqual({
			id: "dolby-vision",
			label: "Dolby Vision",
		});
	});

	test("does not add HDR10 on top of Dolby Vision", () => {
		const badges = getMediaSpecBadges({ videoStreams: [video({ colorTransfer: "smpte2084", doviProfile: 5 })] });

		expect(badges.some((badge) => badge.id === "hdr10")).toBe(false);
		expect(badges.some((badge) => badge.id === "dolby-vision")).toBe(true);
	});

	test("recognises Atmos, TrueHD and DTS:X only from probed audio fields", () => {
		const badges = getMediaSpecBadges({
			audioStreams: [
				audio({ codecName: "truehd", codecLongName: "Dolby TrueHD with Dolby Atmos", isDefault: false }),
				audio({ codecName: "dts", codecLongName: "DTS:X Master Audio" }),
			],
		});

		expect(badges.map((badge) => badge.label)).toEqual(["Dolby Atmos", "Dolby TrueHD", "DTS:X"]);
	});

	test("shows a resolution badge only when stream dimensions are present", () => {
		expect(getMediaSpecBadges({ videoStreams: [video({ width: 3840, height: 2160 })] })).toContainEqual({
			id: "resolution",
			label: "4K UHD",
		});
		expect(getMediaSpecBadges({ videoStreams: [video({ width: 0, height: 0 })] })).toEqual([]);
	});

	test("formats stream bitrates and shows nothing for absent fields", () => {
		const bitrates = getMediaSpecBitrates({
			videoStreams: [video({ bitRate: 25_000_000 })],
			audioStreams: [audio({ bitRate: 1_500_000 })],
		});

		expect(bitrates).toEqual({ video: "25.0 Mbps", audio: "1.5 Mbps" });
		expect(getMediaSpecBitrates({ videoStreams: [video()], audioStreams: [audio()] })).toEqual({ video: null, audio: null });
	});

	test("no badge without the underlying field", () => {
		expect(getMediaSpecBadges(null)).toEqual([]);
		expect(getMediaSpecBadges(undefined)).toEqual([]);
		expect(getMediaSpecBadges({ videoStreams: [], audioStreams: [] })).toEqual([]);
		expect(getMediaSpecBadges({ videoStreams: [video()], audioStreams: [audio()] })).toEqual([
			{ id: "resolution", label: "1080p Full HD" },
		]);
	});

	test("ignores the default stream when a stream is flagged as default", () => {
		const badges = getMediaSpecBadges({
			videoStreams: [video({ colorTransfer: null, isDefault: false }), video({ colorTransfer: "smpte2084", isDefault: true })],
		});

		expect(badges.some((badge) => badge.id === "hdr10")).toBe(true);
	});
});
