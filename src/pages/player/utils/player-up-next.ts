import type { UpNextReason } from "@reelvault/sdk/common";

import { m } from "@/paraglide/messages";

/** Next Up accepts 3–5 entries; the browser sends the limit and never reorders the result. */
export const UP_NEXT_LIMIT = 5;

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
