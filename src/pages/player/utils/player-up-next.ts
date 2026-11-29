import type { UpNextReason } from "@/client/episode-navigation-types";
import { m } from "@/paraglide/messages";

const REASON_LABELS: Record<UpNextReason, () => string> = {
	resume: m.player_up_next_reason_resume,
	unwatched: m.player_up_next_reason_unwatched,
	rewatch: m.player_up_next_reason_rewatch,
	next_episode: m.player_up_next_reason_next_episode,
};

/** Availability and reason are server facts; the label only renders them. */
export function upNextReasonLabel(reason: UpNextReason): string {
	return REASON_LABELS[reason]();
}
