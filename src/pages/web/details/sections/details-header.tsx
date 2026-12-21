import { lazy, Suspense, useState } from "react";

import { useLazyMetadataRefresh } from "@/client/hooks/use-lazy-metadata-refresh";
import { usePlaybackSuggestion } from "@/client/hooks/use-me-playback";
import type { DetailsMetadata } from "@/client/hooks/use-metadata-queries";
import { useBackdropBlur } from "@/client/hooks/use-web-display-preferences";
import { ApiImage } from "@/components/ui/api-image";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";
import { copyToClipboard } from "@/utils/clipboard-utils";
import { getYearFromDate } from "@/utils/date-utils";
import { getMetadataBackdrop, getMetadataPoster } from "@/utils/metadata-utils";

import { DetailsFactsTabs } from "../components/details-facts-tabs";
import { DetailsHeaderDesktopTitle } from "../components/details-header-desktop-title";
import { DetailsHeaderDialogs } from "../components/details-header-dialogs";
import { DetailsHeaderMenu } from "../components/details-header-menu";
import { DetailsHeaderMobile } from "../components/details-header-mobile";
import { DetailsHeaderPoster } from "../components/details-header-poster";
import { DetailsPlayButton, type DetailsSuggestionState } from "../components/details-play-button";
import { DetailsUserRating } from "../components/details-user-rating";
import { DetailsWatchlistButton } from "../components/details-watchlist-button";

// Movie-only playlist control and series-only season progress load only for
// the matching metadata type instead of riding in every details chunk.
const DetailsAddToPlaylist = lazy(async () => {
	const mod = await import("../components/details-add-to-playlist");

	return { default: mod.DetailsAddToPlaylist };
});
const DetailsSeriesProgress = lazy(async () => {
	const mod = await import("../components/details-series-progress");

	return { default: mod.DetailsSeriesProgress };
});

const handleCopyLink = async () => {
	await copyToClipboard(window.location.href, m.components_collection_card_title_link());
};

export default function DetailsHeader({ metadata }: { metadata: DetailsMetadata }) {
	const [identifyOpen, setIdentifyOpen] = useState(false);
	const [downloadOpen, setDownloadOpen] = useState(false);
	const { refreshMetadata, refreshImages, warmRefresh, isRefreshingMetadata, isRefreshingImages } = useLazyMetadataRefresh(metadata.id);

	// Action decisions ride the hero row's included `actions`; smart play is the viewer's own suggestion query.
	const actions = metadata.actions;
	const { data: suggestionData, isPending: suggestionPending, isError: suggestionFailed } = usePlaybackSuggestion(metadata.id);
	let suggestionState: DetailsSuggestionState = "ready";
	if (suggestionPending) suggestionState = "pending";
	else if (suggestionFailed) suggestionState = "failed";
	const playableMediaFileId = suggestionData?.suggestion?.mediaFileId;

	const blurred = useBackdropBlur();
	const backdrop = getMetadataBackdrop(metadata);
	const primary = getMetadataPoster(metadata);
	const year = getYearFromDate(metadata.releaseDate);

	const handleCopyId = async () => {
		await copyToClipboard(metadata.id, m.components_copy_metadata_id());
	};

	return (
		<div className="relative">
			{/* The backdrop also covers the page's top padding (the space under the navbar). */}
			<div className="absolute inset-x-0 -top-20 bottom-0 overflow-hidden xl:-top-28">
				<ApiImage
					fileId={backdrop?.id}
					cacheKey={backdrop?.updatedAt}
					alt=""
					fill
					priority
					sizes="100vw"
					dim={25}
					blurred={blurred}
					className="object-cover grayscale"
				/>
				<div className="from-background/90 via-background/70 to-background absolute inset-0 bg-linear-to-b" />
				<div className="from-background to-background/30 absolute inset-0 bg-linear-to-r via-transparent" />
			</div>

			{/* Shared canvas and gutters with the sections below. The hero fills a viewport at every width and centres its content; the large bottom padding on desktop offsets the navbar clearance. */}
			<div className="cinema-canvas flex min-h-svh flex-col justify-center pt-8 pb-10 sm:pt-10 sm:pb-12 lg:pt-16 lg:pb-56">
				<div className="mx-auto flex w-full flex-col items-center gap-8 lg:flex-row lg:items-start lg:justify-center lg:gap-[clamp(2rem,4vw,6rem)]">
					{/* Compact mobile header: mini poster + title and genres */}
					<DetailsHeaderMobile
						title={metadata.title}
						originalTitle={metadata.originalTitle}
						posterId={primary?.id}
						posterUpdatedAt={primary?.updatedAt}
						avgScore={metadata.rating?.avgScore ?? 0}
						year={year}
						genres={metadata.genres}
					/>

					<DetailsHeaderPoster
						metadataId={metadata.id}
						title={metadata.title}
						posterId={primary?.id}
						posterUpdatedAt={primary?.updatedAt}
						rating={metadata.rating}
					/>

					<div className="w-full min-w-0 lg:max-w-[min(64rem,52vw)] lg:flex-1">
						<DetailsHeaderDesktopTitle
							title={metadata.title}
							originalTitle={metadata.originalTitle}
							year={year}
							genres={metadata.genres}
							metadataId={metadata.id}
						/>

						<div className="mb-8 flex flex-wrap items-center gap-3">
							<DetailsPlayButton suggestion={suggestionData?.suggestion} decision={actions?.play} suggestionState={suggestionState} />
							<DetailsWatchlistButton metadataId={metadata.id} />
							{metadata.type === "movie" && (
								<Suspense fallback={<div aria-hidden="true" className="h-10 w-36" />}>
									<DetailsAddToPlaylist metadataId={metadata.id} />
								</Suspense>
							)}
							<PluginSlotHost
								name="details-action-bar"
								buttonClassName="h-10"
								params={{
									metadataId: metadata.id,
									title: metadata.title,
									mediaType: metadata.type === "tv_show" ? "tv_show" : "movie",
									year: year === "N/A" ? "" : String(year),
								}}
							/>

							<DetailsHeaderMenu
								metadataId={metadata.id}
								playableMediaFileId={playableMediaFileId}
								suggestionState={suggestionState}
								actions={actions}
								pluginParams={{
									metadataId: metadata.id,
									title: metadata.title,
									mediaType: metadata.type === "tv_show" ? "tv_show" : "movie",
									year: year === "N/A" ? "" : String(year),
								}}
								onCopyLink={() => {
									detach(handleCopyLink());
								}}
								onDownloadOpen={() => setDownloadOpen(true)}
								onRefreshMetadata={refreshMetadata}
								onWarmRefresh={warmRefresh}
								onRefreshImages={refreshImages}
								isRefreshingMetadata={isRefreshingMetadata}
								isRefreshingImages={isRefreshingImages}
								onIdentifyOpen={() => setIdentifyOpen(true)}
								onCopyId={() => {
									detach(handleCopyId());
								}}
							/>
						</div>

						{metadata.type === "tv_show" && (
							<div className="mb-8">
								<Suspense fallback={<div aria-hidden="true" className="h-12" />}>
									<DetailsSeriesProgress metadataId={metadata.id} />
								</Suspense>
							</div>
						)}

						{/* Mobile: user rating under the actions (desktop: under the poster) */}
						<div className="mb-8 lg:hidden">
							<DetailsUserRating metadataId={metadata.id} />
						</div>

						<DetailsFactsTabs metadata={metadata} />
					</div>
				</div>
			</div>

			<DetailsHeaderDialogs
				metadataId={metadata.id}
				title={metadata.title}
				mediaType={metadata.type === "tv_show" ? "tv_show" : "movie"}
				year={year}
				playableMediaFileId={playableMediaFileId}
				downloadOpen={downloadOpen}
				onDownloadOpenChange={setDownloadOpen}
				actions={actions}
				identifyOpen={identifyOpen}
				onIdentifyOpenChange={setIdentifyOpen}
			/>
		</div>
	);
}
