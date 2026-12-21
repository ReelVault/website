import { useNavigate } from "@tanstack/react-router";

import { useRefreshEpisode, useRefreshEpisodeImage } from "@/client/hooks/use-episodes";
import { usePlaybackMutations } from "@/client/hooks/use-me-playback";
import type { EpisodeDetailsItem } from "@/client/utils/fields";
import { AppEmptyState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMediaQuery } from "@/hooks/use-media-query";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { preferredEpisodeMediaFile } from "@/utils/episode-play-navigation";

import { DetailsEpisodeCard } from "./details-episode-card";

// Episodes arrive from the season's own granular query (see DetailsSeasons); this list is a pure render.
export function DetailsEpisodes({
	metadataId,
	episodes,
	playback,
}: {
	metadataId: string;
	episodes: EpisodeDetailsItem[];
	playback?: {
		totalEpisodes?: number;
		completedEpisodes?: number;
		episodes?: Record<string, { status?: string; progress?: { position?: number; duration?: number } | null }>;
	};
}) {
	const navigate = useNavigate();
	// Touch devices get a bounded native scroll container instead of the nested custom ScrollArea (V-117 29-F-13).
	const isCoarsePointer = useMediaQuery("(pointer: coarse)");
	// The files of one episode open on their own page; the episode id and its label travel in the URL.
	const openEpisodeFiles = (episode: { id: string; number: number; title?: string | null }) => {
		detach(
			navigate({
				to: "/media-files/$id",
				params: { id: metadataId },
				search: {
					episode: episode.id,
					label: `${episode.number}. ${episode.title ?? m.web_episode_fallback_title({ number: episode.number })}`,
				},
			}),
		);
	};

	const refreshEpisodeMutation = useRefreshEpisode(metadataId);
	const refreshEpisodeImageMutation = useRefreshEpisodeImage(metadataId);
	const {
		resetProgress,
		isResetting,
		resettingMediaFileId,
		markAsWatched,
		isMarkingWatched,
		markingMediaFileId,
		unmarkWatched,
		isUnmarkingWatched,
		unmarkingMediaFileId,
		setWatchState,
		isSettingWatchState,
	} = usePlaybackMutations(metadataId);

	if (episodes.length === 0) {
		return <AppEmptyState title={m.web_no_episodes_in_season()} />;
	}

	// One file per episode, the one the episode card plays: the bulk actions act on what the list shows.
	const seasonFileIds = episodes.flatMap((episode) => {
		const defaultFile = preferredEpisodeMediaFile(episode.mediaFiles, episode.preferredMediaFileId);

		return defaultFile ? [defaultFile.id] : [];
	});
	const markSeason = (watched: boolean) => {
		if (seasonFileIds.length === 0) return;

		detach(setWatchState({ ids: seasonFileIds, watched }));
	};

	const handleToggleWatched = (mediaFileId: string, isWatched: boolean) => {
		if (isWatched) {
			detach(unmarkWatched(mediaFileId));
		} else {
			detach(markAsWatched({ mediaFileId }));
		}
	};

	const episodeList = (
		<div className="grid gap-4 pr-4">
			{episodes.map((episode) => {
				const files = episode.mediaFiles;
				const defaultFile = preferredEpisodeMediaFile(files, episode.preferredMediaFileId);
				const mediaFileId = defaultFile?.id;
				const episodePlayback = playback?.episodes?.[episode.id];

				return (
					<DetailsEpisodeCard
						key={episode.id}
						episode={episode}
						episodePlayback={episodePlayback}
						isEpisodeMarking={isMarkingWatched && markingMediaFileId === mediaFileId}
						isEpisodeUnmarking={isUnmarkingWatched && unmarkingMediaFileId === mediaFileId}
						isEpisodeResetting={isResetting && resettingMediaFileId === mediaFileId}
						onToggleWatched={handleToggleWatched}
						onResetProgress={(fileId) => {
							detach(resetProgress(fileId, "file"));
						}}
						onSelectForFiles={openEpisodeFiles}
						onRefreshEpisode={(id) => refreshEpisodeMutation.mutate(id)}
						onRefreshImage={(id) => refreshEpisodeImageMutation.mutate(id)}
					/>
				);
			})}
		</div>
	);

	return (
		<div className="relative">
			<div className="mb-3 flex flex-wrap gap-2">
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={isSettingWatchState || seasonFileIds.length === 0}
					onClick={() => markSeason(true)}
				>
					{m.web_mark_season_watched()}
				</Button>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={isSettingWatchState || seasonFileIds.length === 0}
					onClick={() => markSeason(false)}
				>
					{m.web_mark_season_unwatched()}
				</Button>
			</div>
			{isCoarsePointer ? (
				<div className="custom-scrollbar h-[80svh] w-full overflow-y-auto lg:h-[65vh]" data-testid="episodes-plain-scroll">
					{episodeList}
				</div>
			) : (
				<ScrollArea className="h-[80svh] w-full lg:h-[65vh]">{episodeList}</ScrollArea>
			)}
		</div>
	);
}
