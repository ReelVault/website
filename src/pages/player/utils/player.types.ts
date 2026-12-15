import type { MediaFile, MediaFileWithRelation, ProfilePreferences, Subtitle } from "@reelvault/sdk";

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

/**
 * Player subtitle entry, derived from the SDK `Subtitle` contract: identity
 * fields are required, descriptive flags stay optional because the player
 * also synthesizes options that did not come from a media file.
 */
export type SubtitleOption = Pick<Subtitle, "id" | "language"> &
	Partial<
		Pick<
			Subtitle,
			"label" | "type" | "format" | "isDefault" | "isForced" | "isHearingImpaired" | "machineTranslated" | "foreignPartsOnly" | "fps"
		>
	>;

export interface SubtitleCandidate {
	providerId: string;
	id: string;
	label?: string | null;
	language: string;
	format: string;
}

/**
 * Subtitle appearance preferences, derived from the SDK `ProfilePreferences`
 * contract (the SDK exports no standalone enum types for these fields), so a
 * new value there reaches the player without a second edit here.
 */
export type SubtitleSize = ProfilePreferences["subtitleSize"];

export type SubtitlePosition = ProfilePreferences["subtitlePosition"];

export type SubtitleColor = ProfilePreferences["subtitleColor"];

export type SubtitleBackground = ProfilePreferences["subtitleBackground"];

export type SubtitlePreferences = Pick<ProfilePreferences, "subtitleSize" | "subtitlePosition" | "subtitleColor" | "subtitleBackground">;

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
