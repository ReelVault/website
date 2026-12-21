import type { ActionDecision, SmartPlaySuggestion } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { actionReason } from "@/utils/action-utils";
import { resumePlaySearch } from "@/utils/episode-play-navigation";

/**
 * The suggestion query's state, so a missing suggestion is never read the same
 * way in every case: pending = still loading (render nothing yet), failed =
 * the suggestion read failed, ready = settled (a missing suggestion is final).
 */
export type DetailsSuggestionState = "pending" | "failed" | "ready";

// The play decision rides the details actions; the file to play comes from the
// viewer's separate smart-play suggestion query.
export function DetailsPlayButton({
	suggestion,
	decision,
	suggestionState,
}: {
	suggestion?: SmartPlaySuggestion | null;
	decision?: ActionDecision;
	suggestionState?: DetailsSuggestionState;
}) {
	const reasonId = useId();

	if (decision === undefined) return null;

	// Still loading the suggestion — stay absent like a missing decision instead
	// of flashing a disabled button that explains nothing.
	if (!suggestion && suggestionState === "pending") return null;

	const label = suggestion && (suggestion.type === "continue" || suggestion.type === "next_episode") ? m.common_continue() : m.web_watch();

	if (decision.allowed && suggestion) {
		return (
			<Button
				size="lg"
				className="w-full max-w-xs max-sm:w-auto"
				nativeButton={false}
				render={
					<Link to="/player/$id" params={{ id: suggestion.mediaFileId }} search={resumePlaySearch(suggestion.resumePositionSeconds)} />
				}
			>
				<Play className="size-5 fill-current" aria-hidden="true" />
				{label}
			</Button>
		);
	}

	// A refusal explains itself through the server reason; an allowed decision
	// without a suggestion is either a failed suggestion read or a title the
	// server settled without a playable file — both say so instead of disabling silently.
	const reason = actionReason(decision) ?? (suggestionState === "failed" ? m.web_check_connection() : m.web_title_no_playable_file());

	return (
		<>
			<Button size="lg" className="w-full max-w-xs max-sm:w-auto" disabled title={reason} aria-describedby={reasonId}>
				<Play className="size-5 fill-current" aria-hidden="true" />
				{label}
			</Button>
			<span id={reasonId} className="text-muted-foreground basis-full text-sm">
				{reason}
			</span>
		</>
	);
}
