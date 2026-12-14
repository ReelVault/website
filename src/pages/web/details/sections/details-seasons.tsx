import type { ActionDecision, ResourceActions } from "@reelvault/sdk";
import { Download } from "lucide-react";
import { type ReactNode, Suspense, useId, useState } from "react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useEpisodesIndex, useSeasonEpisodes } from "@/client/hooks/use-episodes";
import { usePlaybackProgress } from "@/client/hooks/use-me-playback";
import { useSeasons } from "@/client/hooks/use-seasons";
import { AppErrorState } from "@/components/app-states";
import { LazySeasonDownloadDialog } from "@/components/lazy-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { actionDecision, actionReason } from "@/utils/action-utils";
import { seasonWatchedProgress } from "../components/details-episode-utils";
import { DetailsEpisodes } from "../components/details-episodes";
import { SeasonWatchedStatus } from "../components/details-season-watched-status";
import { seasonWatchedAriaLabel } from "../components/details-season-watched-status.utils";
import { SeasonWatchedUpToHere } from "../components/details-season-watched-up-to-here";
import { DetailsSection } from "../components/details-section";

const isKnownSeason = (seasons: Array<{ id: string }>, seasonId: string | null | undefined): seasonId is string =>
	seasonId !== null && seasonId !== undefined && seasons.some((season) => season.id === seasonId);

/** A failed read replaces the section only when no cached seasons survive it. */
function seasonsReadFailed(query: { isError: boolean; data: unknown }): boolean {
	return query.isError && query.data === undefined;
}

type DetailsPlayback = NonNullable<Parameters<typeof DetailsEpisodes>[0]["playback"]> & {
	fileProgress?: Record<string, { status?: string; progress?: { position?: number; duration?: number } | null }>;
};

/** One season's episode list (its own granular query) and its season-level download, shared by the flat and the multi-season layouts. */
function SeasonEpisodes({
	metadataId,
	seasonId,
	playback,
	download,
	shortcutEnabled,
}: {
	metadataId: string;
	seasonId: string | null;
	playback: DetailsPlayback | undefined;
	download: ActionDecision | undefined;
	shortcutEnabled: boolean;
}) {
	const [seasonDownloadOpen, setSeasonDownloadOpen] = useState(false);
	const downloadReasonId = useId();
	const downloadReason = download?.allowed === false ? actionReason(download) : undefined;
	const {
		data: episodesPage,
		isPending: episodesPending,
		isError: episodesError,
		error: episodesFetchError,
		refetch: refetchEpisodes,
	} = useSeasonEpisodes(seasonId);
	const episodes = episodesPage?.data ?? [];

	let episodesContent: ReactNode;
	if (episodesPending) {
		episodesContent = (
			<div className="space-y-3" role="status" aria-label={m.web_loading_seasons()}>
				<Skeleton className="h-24 w-full" />
				<Skeleton className="h-24 w-full" />
			</div>
		);
	} else if (episodesError && episodesPage === undefined) {
		episodesContent = (
			<AppErrorState
				title={m.web_seasons_fetch_failed()}
				description={m.web_check_connection()}
				error={episodesFetchError}
				onRetry={() => detach(refetchEpisodes())}
			/>
		);
	} else {
		episodesContent = <DetailsEpisodes metadataId={metadataId} episodes={episodes} playback={playback} />;
	}

	return (
		<>
			<div className="flex flex-wrap justify-end gap-2">
				<SeasonWatchedUpToHere metadataId={metadataId} episodes={episodes} playback={playback} shortcutEnabled={shortcutEnabled} />
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={download !== undefined && !download.allowed}
					title={downloadReason}
					aria-describedby={downloadReason ? downloadReasonId : undefined}
					onClick={() => setSeasonDownloadOpen(true)}
				>
					<Download className="size-3.5" aria-hidden="true" />
					{m.components_season_download()}
				</Button>
				{downloadReason && (
					<span id={downloadReasonId} className="text-muted-foreground basis-full text-right text-xs">
						{downloadReason}
					</span>
				)}
			</div>

			{seasonDownloadOpen && seasonId && (
				<Suspense fallback={null}>
					<LazySeasonDownloadDialog open={seasonDownloadOpen} onOpenChange={setSeasonDownloadOpen} seasonId={seasonId} />
				</Suspense>
			)}

			<div aria-live="polite">{episodesContent}</div>
		</>
	);
}

export function DetailsSeasons({ metadataId, actions }: { metadataId: string; actions?: ResourceActions }) {
	// Each datum is its own granular query: the slim season list paints the picker, the selected
	// season's episodes load with their section, playback progress feeds checkmarks, and a slim
	// whole-series episode index supplies per-season watched counts for the picker dots.
	const seasonsQuery = useSeasons(metadataId);
	const { data: playback } = usePlaybackProgress(metadataId);
	const { profile } = useCurrentUser();
	const download = actionDecision(actions, "download");
	const seasons = seasonsQuery.data?.data ?? [];
	const regularSeasons = seasons.filter((season) => season.seasonNumber > 0);
	const specialSeasons = seasons.filter((season) => season.seasonNumber === 0);
	// The slim whole-series index only earns its request when watched counts are needed for seasons
	// whose episodes are not already being fetched (the picker, or flat-layout specials). In the
	// flat single-season layout the season's own episode fetch (shared cache key with the section)
	// supplies the count.
	const needsEpisodeIndex = seasonsQuery.data !== undefined && (regularSeasons.length !== 1 || specialSeasons.length > 0);
	const { data: episodesIndexPage } = useEpisodesIndex(metadataId, { enabled: needsEpisodeIndex });
	const { data: regularEpisodesPage } = useSeasonEpisodes(regularSeasons.length === 1 ? (regularSeasons[0]?.id ?? null) : null);
	const episodesOfSeason = (seasonId: string) =>
		needsEpisodeIndex
			? (episodesIndexPage?.data ?? []).filter((episode) => episode.seasonId === seasonId)
			: (regularEpisodesPage?.data ?? []);
	const defaultSeasonId = (seasons.find((season) => season.seasonNumber === 1) ?? seasons[0])?.id ?? null;
	const progressBadge = playback?.totalEpisodes ? (
		<Badge variant="muted" size="lg">
			{`${playback.completedEpisodes}/${playback.totalEpisodes}`}
		</Badge>
	) : undefined;
	// Profile-scoped: the picked season belongs to the profile, not the device.
	const storageKey = `reelvault:season:${profile?.id ?? "none"}:${metadataId}`;

	// The season is derived: user choice → localStorage → season 1. A dead choice falls back to the
	// default. Storage is read here, per render, because the profile-scoped key can change after
	// mount when /me resolves; a value read once at mount would stay under the "none" key.
	const [pickedSeasonId, setPickedSeasonId] = useState<string | null>(null);

	const resolveSelectedSeasonId = (): string | null => {
		if (isKnownSeason(seasons, pickedSeasonId)) return pickedSeasonId;

		const storedSeasonId = localStorage.getItem(storageKey);
		if (isKnownSeason(seasons, storedSeasonId)) return storedSeasonId;

		return defaultSeasonId;
	};
	const selectedSeasonId = resolveSelectedSeasonId();

	const handleSelectSeason = (id: string) => {
		setPickedSeasonId(id);
		localStorage.setItem(storageKey, id);
	};

	if (seasonsReadFailed(seasonsQuery)) {
		return (
			<DetailsSection title={m.player_seasons_and_episodes()}>
				<AppErrorState
					title={m.web_seasons_fetch_failed()}
					description={m.web_check_connection()}
					error={seasonsQuery.error}
					onRetry={() => detach(seasonsQuery.refetch())}
				/>
			</DetailsSection>
		);
	}

	if (seasonsQuery.isPending) {
		return (
			<DetailsSection title={m.player_seasons_and_episodes()}>
				<div className="space-y-6" role="status" aria-label={m.web_loading_seasons()}>
					<div className="flex gap-2">
						<Skeleton className="h-9 w-24" />
						<Skeleton className="h-9 w-24" />
					</div>
					<div className="space-y-3">
						<Skeleton className="h-24 w-full" />
						<Skeleton className="h-24 w-full" />
					</div>
				</div>
			</DetailsSection>
		);
	}

	if (seasons.length === 0) return null;

	// One regular season needs no season picker: show its episodes directly.
	const [regularSeason] = regularSeasons;
	if (regularSeasons.length === 1 && regularSeason) {
		const regularProgress = seasonWatchedProgress(episodesOfSeason(regularSeason.id), playback);
		const regularName = m.components_season_number_label({ number: regularSeason.seasonNumber });

		return (
			<>
				<DetailsSection
					title={m.web_episodes()}
					action={
						<div className="flex items-center gap-2">
							<SeasonWatchedStatus progress={regularProgress} ariaLabel={seasonWatchedAriaLabel(regularName, regularProgress)} />
							{progressBadge}
						</div>
					}
				>
					<div className="flex flex-col gap-8">
						<SeasonEpisodes metadataId={metadataId} seasonId={regularSeason.id} playback={playback} download={download} shortcutEnabled />
					</div>
				</DetailsSection>
				{specialSeasons.map((special) => {
					const specialProgress = seasonWatchedProgress(episodesOfSeason(special.id), playback);
					const specialName = m.components_special_episodes();

					return (
						<DetailsSection
							key={special.id}
							title={m.player_special_episodes()}
							action={<SeasonWatchedStatus progress={specialProgress} ariaLabel={seasonWatchedAriaLabel(specialName, specialProgress)} />}
						>
							<div className="flex flex-col gap-8">
								<SeasonEpisodes
									metadataId={metadataId}
									seasonId={special.id}
									playback={playback}
									download={download}
									shortcutEnabled={false}
								/>
							</div>
						</DetailsSection>
					);
				})}
			</>
		);
	}

	return (
		<DetailsSection title={m.player_seasons_and_episodes()} action={progressBadge}>
			<div className="flex flex-col gap-8">
				<ScrollArea className="w-full whitespace-nowrap">
					<div className="flex w-max gap-3 p-2">
						{seasons.map((season) => {
							const isSelected = season.id === selectedSeasonId;
							const progress = seasonWatchedProgress(episodesOfSeason(season.id), playback);
							const seasonName =
								season.seasonNumber === 0
									? m.components_special_episodes()
									: m.components_season_number_label({ number: season.seasonNumber });

							return (
								<Button
									type="button"
									variant={isSelected ? "default" : "ghost"}
									size="lg"
									key={season.id}
									onClick={() => handleSelectSeason(season.id)}
									className="min-w-20"
									aria-pressed={isSelected}
									aria-label={seasonWatchedAriaLabel(seasonName, progress)}
								>
									<span className="hidden md:inline">{seasonName}</span>
									<span className="inline md:hidden">
										{season.seasonNumber === 0 ? m.components_special_episodes_short() : `S${season.seasonNumber}`}
									</span>
									<SeasonWatchedStatus progress={progress} />
								</Button>
							);
						})}
					</div>
					<ScrollBar orientation="horizontal" />
				</ScrollArea>

				<SeasonEpisodes
					metadataId={metadataId}
					seasonId={selectedSeasonId}
					playback={playback}
					download={download}
					shortcutEnabled={selectedSeasonId !== null}
				/>
			</div>
		</DetailsSection>
	);
}
