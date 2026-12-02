import type { ActionDecision, SmartPlaySuggestion } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { actionReason } from "@/utils/action-utils";

// smartPlay and its decision ride the details-view composite — no separate fetch.
export function DetailsPlayButton({ suggestion, decision }: { suggestion?: SmartPlaySuggestion | null; decision?: ActionDecision }) {
	if (decision === undefined) return null;

	const label = suggestion && (suggestion.type === "continue" || suggestion.type === "next_episode") ? m.common_continue() : m.web_watch();

	if (decision.allowed && suggestion) {
		return (
			<Button
				size="lg"
				className="w-full max-w-xs max-sm:w-auto"
				nativeButton={false}
				render={<Link to="/player/$id" params={{ id: suggestion.mediaFileId }} />}
			>
				<Play className="size-5 fill-current" aria-hidden="true" />
				{label}
			</Button>
		);
	}

	return (
		<Button size="lg" className="w-full max-w-xs max-sm:w-auto" disabled title={actionReason(decision)}>
			<Play className="size-5 fill-current" aria-hidden="true" />
			{label}
		</Button>
	);
}
