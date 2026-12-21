import { useState } from "react";

import { useSpoilerFree } from "@/client/hooks/use-spoiler-free";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { shouldHideSpoiler } from "@/utils/spoiler-free";

interface SpoilerTextProps {
	text: string | null | undefined;
	watched: boolean;
	fallback?: string;
	className?: string;
}

/** One reveal rule for summaries in details, heroes and cards; titles and artwork stay visible. */
export function SpoilerText({ text, watched, fallback, className }: SpoilerTextProps) {
	const spoilerFree = useSpoilerFree();
	const [revealed, setRevealed] = useState(false);
	const hidden = shouldHideSpoiler(spoilerFree, watched) && !revealed;
	const content = text !== null && text !== undefined && text !== "" ? text : fallback;

	return (
		<p className={className}>
			{hidden ? (
				<>
					<span>{m.web_spoiler_hidden()}</span>{" "}
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={(event) => {
							// Summaries can sit inside a card link; revealing must never activate that link.
							event.preventDefault();
							event.stopPropagation();
							setRevealed(true);
						}}
					>
						{m.web_spoiler_reveal()}
					</Button>
				</>
			) : (
				content
			)}
		</p>
	);
}
