import { useNavigate, useSearch } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { EpisodeSummary } from "@/client/episode-navigation-api";
import { useEpisodeNeighbors } from "@/client/hooks/use-episode-navigation";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatEpisodeLabel, playableMediaFileId, resumePlaySearch } from "@/utils/episode-play-navigation";
import { usePlayerActions, usePlayerInfo } from "../player-context";

/** Previous/next come from the server, cross season boundaries and stop at the series edges. */
export function PlayerEpisodeNeighbors() {
	const info = usePlayerInfo();
	const actions = usePlayerActions();
	const navigate = useNavigate();
	const search = useSearch({ from: "/player/$id" });
	const { data, isPending } = useEpisodeNeighbors(info.metadataId, info.episodeId, { enabled: Boolean(info.episodeId) });

	const previous = data?.previous ?? null;
	const next = data?.next ?? null;
	const isLoading = isPending && Boolean(info.episodeId);

	const play = (episode: EpisodeSummary) => {
		const targetMediaFileId = playableMediaFileId(episode);
		if (!targetMediaFileId) return;

		actions.setUserPlayIntent(true);
		detach(() => actions.syncPlaybackProgress(true));
		detach(() =>
			navigate({
				to: "/player/$id",
				params: { id: targetMediaFileId },
				search: {
					...resumePlaySearch(episode.resumePositionSeconds),
					...(search.collection ? { collection: true, collectionId: search.collectionId } : {}),
				},
				replace: true,
			}),
		);
	};

	return (
		<div className="border-border/60 flex flex-col gap-2 border-t pt-2">
			<span className="text-primary text-[10px] font-black tracking-wider uppercase">{m.player_play_from_here()}</span>
			<div className="flex items-center gap-2">
				<Button
					type="button"
					size="sm"
					variant="outline"
					className="min-w-0 flex-1"
					disabled={!previous || isLoading || !playableMediaFileId(previous)}
					aria-label={m.player_play_previous_episode()}
					title={previous ? formatEpisodeLabel(previous) : undefined}
					onClick={() => previous && play(previous)}
				>
					<ChevronLeft className="size-4 shrink-0" aria-hidden="true" />
					<span className="line-clamp-1">{previous ? formatEpisodeLabel(previous) : m.player_play_previous_episode()}</span>
				</Button>
				<Button
					type="button"
					size="sm"
					variant="outline"
					className="min-w-0 flex-1"
					disabled={!next || isLoading || !playableMediaFileId(next)}
					aria-label={m.player_play_next_episode()}
					title={next ? formatEpisodeLabel(next) : undefined}
					onClick={() => next && play(next)}
				>
					<span className="line-clamp-1">{next ? formatEpisodeLabel(next) : m.player_play_next_episode()}</span>
					<ChevronRight className="size-4 shrink-0" aria-hidden="true" />
				</Button>
			</div>
		</div>
	);
}
