import type { MediaFileWithRelation } from "@reelvault/sdk";

import { formatBitrate } from "./format-utils";

type VideoStream = MediaFileWithRelation["videoStreams"][number];
type AudioStream = MediaFileWithRelation["audioStreams"][number];

type VideoStreamInfo = Pick<VideoStream, "width" | "height" | "colorTransfer" | "doviProfile" | "bitRate" | "isDefault">;
type AudioStreamInfo = Pick<AudioStream, "codecName" | "codecLongName" | "bitRate" | "isDefault">;

export interface DetailsMediaTechnical {
	videoStreams?: readonly VideoStreamInfo[] | null;
	audioStreams?: readonly AudioStreamInfo[] | null;
}

export interface MediaSpecBadge {
	id: string;
	label: string;
}

const pickDefault = <T extends { isDefault: boolean }>(streams: readonly T[] | null | undefined): T | undefined =>
	streams?.find((stream) => stream.isDefault) ?? streams?.[0];

const ATMOS_LABEL = /\batmos\b/i;
const TRUEHD_LABEL = /\btruehd\b/i;
const DTS_X_LABEL = /\bdts[\s:-]*x\b/i;

function resolutionLabel(width: number, height: number) {
	if (!(width && height)) return null;

	if (height >= 2160) return "4K UHD";
	if (height >= 1440) return "1440p";
	if (height >= 1080) return "1080p Full HD";
	if (height >= 720) return "720p";
	if (height >= 480) return "480p";

	return `${width}×${height}`;
}

/**
 * Badges come only from probed stream fields. File names, quality tags and
 * metadata titles are deliberately never inspected.
 */
export function getMediaSpecBadges(technical: DetailsMediaTechnical | null | undefined): MediaSpecBadge[] {
	const badges: MediaSpecBadge[] = [];
	const video = pickDefault(technical?.videoStreams);
	const audioStreams = technical?.audioStreams ?? [];

	if (video) {
		if (video.doviProfile != null) badges.push({ id: "dolby-vision", label: "Dolby Vision" });
		else if (video.colorTransfer === "smpte2084") badges.push({ id: "hdr10", label: "HDR10" });
		else if (video.colorTransfer === "arib-std-b67") badges.push({ id: "hlg", label: "HLG" });

		const resolution = resolutionLabel(video.width, video.height);
		if (resolution) badges.push({ id: "resolution", label: resolution });
	}

	for (const audio of audioStreams) {
		const longName = audio.codecLongName ?? "";
		if (ATMOS_LABEL.test(longName)) badges.push({ id: "atmos", label: "Dolby Atmos" });
		if (TRUEHD_LABEL.test(longName) || audio.codecName.toLowerCase() === "truehd") badges.push({ id: "truehd", label: "Dolby TrueHD" });
		if (DTS_X_LABEL.test(longName) || audio.codecName.toLowerCase() === "dtsx") badges.push({ id: "dts-x", label: "DTS:X" });
	}

	return badges.filter((badge, index) => badges.findIndex((candidate) => candidate.id === badge.id) === index);
}

/** Stream bitrates are preferred over the container-wide bitrate. */
export function getMediaSpecBitrates(technical: DetailsMediaTechnical | null | undefined): { video: string | null; audio: string | null } {
	return {
		video: formatBitrate(pickDefault(technical?.videoStreams)?.bitRate),
		audio: formatBitrate(pickDefault(technical?.audioStreams)?.bitRate),
	};
}
