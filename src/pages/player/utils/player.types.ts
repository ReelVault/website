import type { MediaFile, MediaFileWithRelation, SmartPlaySuggestion } from "@reelvault/sdk";
import type { PlaybackSessionWithQueue } from "@/client/episode-navigation-types";

/**
 * Single source of truth for the media file shape the player needs.
 * Previously duplicated in both `app-player.tsx` and `use-player-controller.hook.ts`.
 */
export type PlayerMediaFile = Pick<MediaFile, "metadataId" | "duration" | "episodeId"> &
	Pick<MediaFileWithRelation, "audioStreams" | "videoStreams">;

export interface CurrentEpisodeInfo {
	episodeId: string;
	seasonNumber: number;
	episodeNumber: number;
	title: string | null;
}

/** The next target, including its optional display fields, comes from the server. */
export type NextEpisodeInfo = SmartPlaySuggestion;

export type AudioStream = MediaFileWithRelation["audioStreams"][number];

/** Session creation carries the queue position; replays of the same session keep it. */
export type PlayerSession = PlaybackSessionWithQueue;

/**
 * User-controlled playback settings, grouped so they travel as one unit
 * (page -> AppPlayer -> PlayerProvider) instead of loose props each.
 */
export interface PlaybackSettings {
	maxBitrate?: number;
	audioStreamIndex?: number;
}

export interface PlaybackSettingsActions {
	onQualityChange: (maxBitrate?: number) => void;
	onAudioStreamChange: (audioStreamIndex?: number) => void;
}

export interface SubtitleOption {
	id: string;
	label?: string | null;
	language: string;
	type?: "embedded" | "external";
	format?: string;
	isDefault?: boolean;
	isForced?: boolean;
	isHearingImpaired?: boolean;
	machineTranslated?: boolean;
	foreignPartsOnly?: boolean;
	fps?: number | null;
}

export interface SubtitleCandidate {
	providerId: string;
	id: string;
	label?: string | null;
	language: string;
	format: string;
}

export type SubtitleSize = "small" | "normal" | "large" | "extra-large";

export type SubtitlePosition = "bottom" | "top" | "middle";

export type SubtitleColor = "white" | "yellow" | "cyan" | "green";

export type SubtitleBackground = "none" | "semi" | "solid";

export interface SubtitlePreferences {
	subtitleSize: SubtitleSize;
	subtitlePosition: SubtitlePosition;
	subtitleColor: SubtitleColor;
	subtitleBackground: SubtitleBackground;
}

export type CaptionFormat = "vtt" | "srt" | "ssa" | "ass";

const BITMAP_SUBTITLE_FORMATS = new Set([
	"hdmv_pgs_subtitle",
	"pgssub",
	"pgs",
	"dvd_subtitle",
	"dvdsub",
	"vobsub",
	"xsub",
	"dvb_subtitle",
	"dvb_teletext",
	"arib_caption",
]);

const LEADING_DOT_REGEX = /^\./;

export function isBitmapSubtitle(format?: string | null): boolean {
	if (!format) return false;

	return BITMAP_SUBTITLE_FORMATS.has(format.toLowerCase().trim().replace(LEADING_DOT_REGEX, ""));
}

const FORMAT_MAP: Record<string, CaptionFormat> = {
	vtt: "vtt",
	webvtt: "vtt",
	srt: "srt",
	subrip: "vtt",
	ass: "ass",
	ssa: "ssa",
	mov_text: "vtt",
	text: "vtt",
};

export function toCaptionFormat(format?: string): CaptionFormat | undefined {
	if (!format || isBitmapSubtitle(format)) return undefined;

	const normalized = format.toLowerCase().trim().replace(LEADING_DOT_REGEX, "");

	return FORMAT_MAP[normalized] ?? "vtt";
}

/**
 * Embedded ASS/SSA is extracted by the server as WebVTT, so it renders in the
 * browser. External ASS is served as the original text, which the overlay
 * cannot draw faithfully — ask before switching to it. Format comes from the
 * DTO, never from the file name.
 */
export function needsAssBurnInConfirmation(subtitle: { format?: string | null; type?: "embedded" | "external" | null }): boolean {
	if (subtitle.type === "embedded") return false;

	const format = subtitle.format?.toLowerCase().trim().replace(LEADING_DOT_REGEX, "");

	return format === "ass" || format === "ssa";
}
