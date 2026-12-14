import { useId } from "react";
import { useEpisodes } from "@/client/hooks/use-episodes";
import { useSeasons } from "@/client/hooks/use-seasons";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { m } from "@/paraglide/messages";

interface ReassignTvSelectorsProps {
	metadataId: string;
	selectedSeasonId: string | null;
	onSeasonChange: (seasonId: string | null) => void;
	selectedEpisodeId: string | null;
	onEpisodeChange: (episodeId: string | null) => void;
}

export function ReassignTvSelectors({
	metadataId,
	selectedSeasonId,
	onSeasonChange,
	selectedEpisodeId,
	onEpisodeChange,
}: ReassignTvSelectorsProps) {
	const seasonId = useId();
	const episodeId = useId();
	const seasonsQuery = useSeasons(metadataId);
	const localSeasons = seasonsQuery.data?.data ?? [];

	const episodesQuery = useEpisodes(selectedSeasonId);
	const localEpisodes = episodesQuery.data?.data ?? [];

	return (
		<div className="border-border/80 bg-muted/20 grid grid-cols-2 gap-3 rounded-lg border p-3">
			<div className="space-y-1.5">
				<Label size="xs" htmlFor={seasonId}>
					{m.components_select_season_label()}
				</Label>
				<Select value={selectedSeasonId ?? ""} onValueChange={onSeasonChange}>
					<SelectTrigger id={seasonId} density="compact">
						<SelectValue placeholder={m.common_select_season()} />
					</SelectTrigger>
					<SelectContent>
						{localSeasons.map((season) => (
							<SelectItem key={season.id} value={season.id}>
								{season.seasonNumber === 0
									? m.components_special_episodes()
									: m.components_season_number_label({ number: season.seasonNumber })}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>

			<div className="space-y-1.5">
				<Label size="xs" htmlFor={episodeId}>
					{m.components_select_episode_label()}
				</Label>
				<Select value={selectedEpisodeId ?? ""} onValueChange={onEpisodeChange} disabled={!selectedSeasonId || localEpisodes.length === 0}>
					<SelectTrigger id={episodeId} density="compact">
						<SelectValue placeholder={selectedSeasonId ? m.common_select_episode() : m.common_select_season_first()} />
					</SelectTrigger>
					<SelectContent>
						{localEpisodes.map((ep) => (
							<SelectItem key={ep.id} value={ep.id}>
								{m.components_episode_numbered({ number: ep.episodeNumber, title: ep.title ?? "" })}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
		</div>
	);
}
