import { Link } from "@tanstack/react-router";

import { useSeriesProgress } from "@/client/hooks/use-episode-navigation";
import { AppErrorState } from "@/components/app-states";
import { QuerySection } from "@/components/query-section";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatEpisodeLabel, playableMediaFileId, resumePlaySearch } from "@/utils/episode-play-navigation";

/** Series progress, next episode and last-watched summary come from the server's progress view. */
export function DetailsSeriesProgress({ metadataId }: { metadataId: string }) {
	const { data, isPending, isError, error, refetch } = useSeriesProgress(metadataId);

	return (
		<QuerySection
			data={data}
			isPending={isPending}
			isError={isError}
			error={error}
			onRetry={() => detach(refetch())}
			loading={
				<div className="max-w-3xl" role="status" aria-label={m.components_states_loading()} aria-busy="true">
					<Skeleton className="h-28 w-full" />
				</div>
			}
			errorSlot={
				<div className="max-w-3xl">
					<AppErrorState
						title={m.details_series_fetch_failed()}
						description={m.web_check_connection()}
						error={error}
						onRetry={() => detach(refetch())}
					/>
				</div>
			}
		>
			{(seriesProgress) => {
				const { watched, total, percent, nextEpisode, lastWatchedEpisode } = seriesProgress;
				const progressText = m.details_series_progress({ watched, total, percent });
				const nextMediaFileId = nextEpisode ? playableMediaFileId(nextEpisode) : null;

				return (
					<Card variant="subtle" padding="compact" role="region" aria-label={progressText} className="max-w-3xl gap-2">
						<span className="text-foreground text-sm font-medium">{progressText}</span>
						<Progress value={percent} aria-label={progressText} className="w-full gap-1.5" />

						{total === 0 ? (
							<p className="text-muted-foreground text-xs" data-testid="series-progress-empty">
								{m.details_series_no_episodes()}
							</p>
						) : (
							<>
								<div className="flex flex-wrap items-center justify-between gap-2 pt-1">
									<span className="text-primary text-xs font-black tracking-wider uppercase">{m.details_series_up_next()}</span>
									{nextEpisode ? (
										<div className="flex flex-wrap items-center gap-2">
											<span className="text-foreground text-xs">{formatEpisodeLabel(nextEpisode)}</span>
											{nextMediaFileId ? (
												<Button
													nativeButton={false}
													size="sm"
													variant="outline"
													render={
														<Link
															to="/player/$id"
															params={{ id: nextMediaFileId }}
															search={resumePlaySearch(nextEpisode.resumePositionSeconds)}
														/>
													}
													aria-label={m.player_play_from_here()}
												>
													{m.player_play_from_here()}
												</Button>
											) : (
												<Button size="sm" variant="outline" disabled aria-label={m.player_play_from_here()}>
													{m.player_play_from_here()}
												</Button>
											)}
										</div>
									) : (
										<p className="text-muted-foreground text-xs" data-testid="series-progress-caught-up">
											{m.details_series_all_caught_up()}
										</p>
									)}
								</div>
								<p className="text-muted-foreground text-xs">
									{lastWatchedEpisode
										? m.details_series_last_watched({ episode: formatEpisodeLabel(lastWatchedEpisode) })
										: m.details_series_not_started()}
								</p>
							</>
						)}
					</Card>
				);
			}}
		</QuerySection>
	);
}
