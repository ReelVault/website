import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";

/**
 * Optional DTO fields an audio-description track can expose. The current SDK
 * audio stream DTO has neither, so the AD badge stays dormant until the server
 * contract adds one — no title or filename guessing in the player.
 */
export interface AudioDescriptionFlags {
	isAudioDescription?: boolean;
	isVisualImpaired?: boolean;
}

export interface AudioTrackBadgeFlags extends AudioDescriptionFlags {
	isCommentary?: boolean;
}

export function hasAudioDescriptionFlag(stream: AudioDescriptionFlags): boolean {
	return stream.isAudioDescription === true || stream.isVisualImpaired === true;
}

export function AudioTrackBadges({ stream }: { stream: AudioTrackBadgeFlags }) {
	return (
		<>
			{stream.isCommentary === true && (
				<Badge variant="warning" size="xs" className="shrink-0">
					{m.player_commentary_badge()}
				</Badge>
			)}
			{hasAudioDescriptionFlag(stream) && (
				<Badge variant="info" size="xs" className="shrink-0">
					{m.player_audio_description_badge()}
				</Badge>
			)}
		</>
	);
}
