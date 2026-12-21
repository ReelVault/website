import type { MediaFileWithRelation } from "@reelvault/sdk";

import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";

/** Flags come from the audio stream DTO; titles and file names are never inspected. */
export type AudioTrackBadgeFlags = Partial<Pick<MediaFileWithRelation["audioStreams"][number], "isCommentary" | "isVisualImpaired">>;

export function AudioTrackBadges({ stream }: { stream: AudioTrackBadgeFlags }) {
	return (
		<>
			{stream.isCommentary === true && (
				<Badge variant="warning" size="xs" className="shrink-0">
					{m.player_commentary_badge()}
				</Badge>
			)}
			{stream.isVisualImpaired === true && (
				<Badge
					variant="info"
					size="xs"
					className="shrink-0"
					title={m.player_audio_description_badge()}
					aria-label={m.player_audio_description_badge()}
				>
					{m.player_audio_description_badge_short()}
				</Badge>
			)}
		</>
	);
}
