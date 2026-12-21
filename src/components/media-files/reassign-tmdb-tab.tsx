import { Check, Search } from "lucide-react";
import { type ReactNode, startTransition, useState } from "react";

import { useAdminReassignMediaFile } from "@/client/hooks/use-admin-media";
import { flattenProviderSearchResults, useProviderSearch } from "@/client/hooks/use-providers";
import { buildProviderReassignBody } from "@/client/reassign-payloads";
import { AppEmptyState } from "@/components/app-states";
import { CandidateSkeletonList } from "@/components/candidate-skeleton";
import { ProviderCandidateCard } from "@/components/provider-candidate-card";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

import { ReassignTmdbSearchForm, type TmdbSearchParams } from "./reassign-tmdb-search-form";

interface ReassignTmdbTabProps {
	mediaFileId: string;
	mediaType: "movie" | "tv_show";
	initialTitle: string;
	initialYear?: number;
	/** The dialog keeps its results in a scrollable box; the page scrolls with the whole page. */
	variant: "dialog" | "page";
	onSuccess: () => void;
}

export function ReassignTmdbTab({ mediaFileId, mediaType, initialTitle, initialYear, variant, onSuccess }: ReassignTmdbTabProps) {
	const [searchParams, setSearchParams] = useState<TmdbSearchParams>({ title: initialTitle, year: initialYear });
	// Read when a result is applied, so an edit after the last search still counts.
	const [seasonNumber, setSeasonNumber] = useState("1");
	const [episodeNumber, setEpisodeNumber] = useState("1");

	const { reassignMediaFile, isReassigning } = useAdminReassignMediaFile();

	const tmdbQuery = useProviderSearch({
		mediaType,
		title: searchParams.title,
		year: searchParams.year,
	});

	const handleApplyTmdb = (providerId: string, externalId: string): void => {
		startTransition(async () => {
			try {
				await reassignMediaFile({
					mediaFileId,
					body: buildProviderReassignBody(mediaType, providerId, externalId, seasonNumber, episodeNumber),
				});
				onSuccess();
			} catch {
				// handled in hook
			}
		});
	};

	const tmdbCandidates = flattenProviderSearchResults(tmdbQuery.data);

	let tmdbContent: ReactNode;
	if (tmdbQuery.isFetching && tmdbQuery.data === undefined) {
		tmdbContent = (
			<div className="grid gap-3 sm:grid-cols-2">
				<CandidateSkeletonList variant="default" keyPrefix="tmdb-skel" />
			</div>
		);
	} else if (tmdbQuery.isError && tmdbQuery.data === undefined) {
		tmdbContent = (
			<AppEmptyState
				icon={Search}
				title={m.components_reassign_tmdb_error()}
				description={m.components_reassign_tmdb_provider_error()}
				className="min-h-40"
				action={
					<Button
						variant="outline"
						size="sm"
						onClick={() =>
							startTransition(async () => {
								await tmdbQuery.refetch();
							})
						}
					>
						{m.common_try_again()}
					</Button>
				}
			/>
		);
	} else if (tmdbCandidates.length === 0) {
		tmdbContent = (
			<AppEmptyState
				icon={Search}
				title={m.components_reassign_tmdb_no_results()}
				description={m.components_reassign_tmdb_hint()}
				className="min-h-40"
			/>
		);
	} else {
		tmdbContent = (
			<div className="grid gap-3 sm:grid-cols-2">
				{tmdbCandidates.map((candidate) => (
					<ProviderCandidateCard
						key={`${candidate.providerId}-${candidate.externalId}`}
						candidate={candidate}
						disabled={isReassigning}
						action={
							<>
								<Check className="size-3.5" />
								{m.common_assign_this_title()}
							</>
						}
						onApply={handleApplyTmdb}
					/>
				))}
			</div>
		);
	}

	return (
		<div className="space-y-4 pt-3">
			<ReassignTmdbSearchForm
				initialTitle={initialTitle}
				initialYear={initialYear}
				mediaType={mediaType}
				isSearching={tmdbQuery.isFetching}
				onSearch={setSearchParams}
				seasonNumber={seasonNumber}
				episodeNumber={episodeNumber}
				onSeasonNumberChange={setSeasonNumber}
				onEpisodeNumberChange={setEpisodeNumber}
			/>

			<div className={variant === "dialog" ? "max-h-[50vh] overflow-y-auto pr-1" : undefined}>{tmdbContent}</div>
		</div>
	);
}
