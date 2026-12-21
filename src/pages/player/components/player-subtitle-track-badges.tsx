import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";

import { formatFps } from "../utils/player-fps";
import { isBitmapSubtitle, type SubtitleOption } from "../utils/player.types";

/** Everything shown here comes from the subtitle DTO; labels and file names are never guessed. */
export type SubtitleTrackBadgeFlags = Pick<
	SubtitleOption,
	"format" | "isForced" | "isHearingImpaired" | "machineTranslated" | "foreignPartsOnly" | "fps"
>;

export function SubtitleTrackBadges({ subtitle }: { subtitle: SubtitleTrackBadgeFlags }) {
	const fps =
		isBitmapSubtitle(subtitle.format) && subtitle.fps != null && Number.isFinite(subtitle.fps) && subtitle.fps > 0
			? formatFps(subtitle.fps)
			: null;

	return (
		<>
			{subtitle.isHearingImpaired === true && (
				<Badge variant="info" size="xs" className="shrink-0" title={m.player_sdh_badge_label()} aria-label={m.player_sdh_badge_label()}>
					{m.player_sdh_word()}
				</Badge>
			)}
			{subtitle.isForced === true && (
				<Badge variant="warning-outline" size="xs" className="shrink-0">
					{m.player_forced_word()}
				</Badge>
			)}
			{subtitle.machineTranslated === true && (
				<Badge
					variant="muted"
					size="xs"
					className="shrink-0"
					title={m.player_machine_translated_label()}
					aria-label={m.player_machine_translated_label()}
				>
					{m.player_machine_translated_badge()}
				</Badge>
			)}
			{subtitle.foreignPartsOnly === true && (
				<Badge variant="info-outline" size="xs" className="shrink-0">
					{m.player_foreign_parts_only_badge()}
				</Badge>
			)}
			{fps !== null && (
				<Badge
					variant="outline"
					size="xs"
					font="mono"
					className="shrink-0"
					title={m.player_subtitle_fps_label({ fps })}
					aria-label={m.player_subtitle_fps_label({ fps })}
				>
					{m.player_subtitle_fps_badge({ fps })}
				</Badge>
			)}
		</>
	);
}
