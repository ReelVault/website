import { SkipBack, SkipForward } from "lucide-react";

import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { usePlayerActions, usePlayerInfo, usePlayerTime } from "../player-context";
import { resolveChapterSeekTarget } from "../utils/player-chapters";
import { PlayerControlButton } from "./player-control-button";

/** Isolated leaf: it follows the playhead so the rest of the footer does not. */
export function PlayerChapterControls() {
	const chapters = usePlayerInfo().chapters ?? [];
	const { currentTime } = usePlayerTime();
	const { seek } = usePlayerActions();

	if (chapters.length === 0) return null;

	const previous = resolveChapterSeekTarget(chapters, currentTime, -1);
	const next = resolveChapterSeekTarget(chapters, currentTime, 1);
	const jump = (target: number | null) => {
		if (target !== null) detach(() => seek(target));
	};

	return (
		<>
			<PlayerControlButton
				description={m.player_previous_chapter()}
				ariaLabel={m.player_previous_chapter()}
				render={
					<button type="button" disabled={previous === null} onClick={() => jump(previous)} aria-label={m.player_previous_chapter()} />
				}
			>
				<SkipBack className="size-5" />
			</PlayerControlButton>
			<PlayerControlButton
				description={m.player_next_chapter()}
				ariaLabel={m.player_next_chapter()}
				render={<button type="button" disabled={next === null} onClick={() => jump(next)} aria-label={m.player_next_chapter()} />}
			>
				<SkipForward className="size-5" />
			</PlayerControlButton>
		</>
	);
}
