import { Download } from "lucide-react";
import { Suspense, useState } from "react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useDetailsView } from "@/client/hooks/use-metadata-queries";
import { AppErrorState } from "@/components/app-states";
import { LazySeasonDownloadDialog } from "@/components/lazy-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { actionDecision, actionReason } from "@/utils/action-utils";
import { DetailsEpisodes } from "../components/details-episodes";
import { DetailsSection } from "../components/details-section";

const isKnownSeason = (seasons: Array<{ id: string }>, seasonId: string | null | undefined): seasonId is string =>
	seasonId !== null && seasonId !== undefined && seasons.some((season) => season.id === seasonId);

export function DetailsSeasons({ metadataId }: { metadataId: string }) {
	// Seasons AND their full episode lists ride the details-view composite —
	// no separate seasons/episodes fetches.
	const { data: view, isPending: isViewPending, isError: isViewError, error: viewError, refetch: refetchView } = useDetailsView(metadataId);
	const { profile } = useCurrentUser();
	const playback = view?.userState.progress ?? undefined;
	const download = actionDecision(view?.actions, "download");
	const seasons = view?.seasons ?? [];
	const defaultSeasonId = (seasons.find((season) => season.seasonNumber === 1) ?? seasons[0])?.id ?? null;
	// Profile-scoped: the picked season belongs to the profile, not the device.
	const storageKey = `reelvault:season:${profile?.id ?? "none"}:${metadataId}`;

	// Read the saved choice once (lazy init — SPA, no hydration); the season is derived:
	// user choice → localStorage → season 1. A dead choice falls back to the default.
	const [storedSeasonId] = useState(() => localStorage.getItem(storageKey));
	const [pickedSeasonId, setPickedSeasonId] = useState<string | null>(null);
	const [seasonDownloadOpen, setSeasonDownloadOpen] = useState(false);

	const resolveSelectedSeasonId = (): string | null => {
		if (isKnownSeason(seasons, pickedSeasonId)) return pickedSeasonId;

		if (isKnownSeason(seasons, storedSeasonId)) return storedSeasonId;

		return defaultSeasonId;
	};
	const selectedSeasonId = resolveSelectedSeasonId();

	const handleSelectSeason = (id: string) => {
		setPickedSeasonId(id);
		localStorage.setItem(storageKey, id);
	};

	if (isViewError) {
		return (
			<DetailsSection title={m.player_seasons_and_episodes()}>
				<AppErrorState
					title={m.web_seasons_fetch_failed()}
					description={m.web_check_connection()}
					error={viewError}
					onRetry={() => detach(refetchView())}
				/>
			</DetailsSection>
		);
	}

	if (isViewPending) {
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

	return (
		<DetailsSection
			title={m.player_seasons_and_episodes()}
			action={
				playback?.totalEpisodes ? (
					<Badge variant="muted" size="lg">
						{`${playback.completedEpisodes}/${playback.totalEpisodes}`}
					</Badge>
				) : undefined
			}
		>
			<div className="flex flex-col gap-8">
				<ScrollArea className="w-full whitespace-nowrap">
					<div className="flex w-max gap-3 p-2">
						{seasons.map((season) => {
							const isSelected = season.id === selectedSeasonId;

							return (
								<Button
									type="button"
									variant={isSelected ? "default" : "ghost"}
									size="lg"
									key={season.id}
									onClick={() => handleSelectSeason(season.id)}
									className="min-w-20"
								>
									<span className="hidden md:inline">
										{season.seasonNumber === 0
											? m.components_special_episodes()
											: m.components_season_number_label({ number: season.seasonNumber })}
									</span>
									<span className="inline md:hidden">
										{season.seasonNumber === 0 ? m.components_special_episodes_short() : `S${season.seasonNumber}`}
									</span>
								</Button>
							);
						})}
					</div>
					<ScrollBar orientation="horizontal" />
				</ScrollArea>

				<div className="flex justify-end">
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={download !== undefined && !download.allowed}
						title={download?.allowed === false ? actionReason(download) : undefined}
						onClick={() => setSeasonDownloadOpen(true)}
					>
						<Download className="size-3.5" aria-hidden="true" />
						{m.components_season_download()}
					</Button>
				</div>

				{seasonDownloadOpen && selectedSeasonId && (
					<Suspense fallback={null}>
						<LazySeasonDownloadDialog open={seasonDownloadOpen} onOpenChange={setSeasonDownloadOpen} seasonId={selectedSeasonId} />
					</Suspense>
				)}

				<div aria-live="polite">
					<DetailsEpisodes
						metadataId={metadataId}
						episodes={seasons.find((season) => season.id === selectedSeasonId)?.episodes ?? []}
						playback={playback}
					/>
				</div>
			</div>
		</DetailsSection>
	);
}
