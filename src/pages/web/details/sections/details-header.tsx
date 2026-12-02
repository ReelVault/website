import type { MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import { useState } from "react";
import { useLazyMetadataRefresh } from "@/client/hooks/use-lazy-metadata-refresh";
import { useDetailsView } from "@/client/hooks/use-metadata-queries";
import { useBackdropBlur } from "@/client/hooks/use-web-display-preferences";
import type { detailsViewFields } from "@/client/utils/fields";
import { SectionHeading } from "@/components/section-heading";
import { SpoilerText } from "@/components/spoiler-text";
import { ApiImage } from "@/components/ui/api-image";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";
import { copyToClipboard } from "@/utils/clipboard-utils";
import { getYearFromDate } from "@/utils/date-utils";
import { getMetadataBackdrop, getMetadataPoster } from "@/utils/metadata-utils";
import { isTitleWatched } from "@/utils/spoiler-free";
import { DetailsHeaderDesktopTitle } from "../components/details-header-desktop-title";
import { DetailsHeaderDialogs } from "../components/details-header-dialogs";
import { DetailsHeaderMenu } from "../components/details-header-menu";
import { DetailsHeaderMobile } from "../components/details-header-mobile";
import { DetailsHeaderPoster } from "../components/details-header-poster";
import { DetailsPlayButton } from "../components/details-play-button";
import { DetailsSeriesProgress } from "../components/details-series-progress";
import { DetailsUserRating } from "../components/details-user-rating";
import { DetailsWatchlistButton } from "../components/details-watchlist-button";

const handleCopyLink = async () => {
	await copyToClipboard(window.location.href, m.components_collection_card_title_link());
};

export default function DetailsHeader({ metadata }: { metadata: RequireFields<MetadataWithRelation, typeof detailsViewFields> }) {
	const [identifyOpen, setIdentifyOpen] = useState(false);
	const [downloadOpen, setDownloadOpen] = useState(false);
	const { refreshMetadata, refreshImages } = useLazyMetadataRefresh(metadata.id);

	// Smart play and the server-owned action decisions come with the details payload.
	const { data: view } = useDetailsView(metadata.id);
	const playableMediaFileId = view?.smartPlay?.mediaFileId;
	const actions = view?.actions;
	const titleWatched = isTitleWatched({ isWatched: view?.userState.isWatched, status: view?.userState.progress?.status });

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

			<div className="cinema-shell flex min-h-svh flex-col justify-start pt-10 pb-12 lg:pt-16 2xl:max-w-[90rem]">
				<div className="flex flex-col items-center gap-8 lg:flex-row lg:items-start lg:justify-center lg:gap-16">
					{/* Compact mobile header: mini poster + title and genres */}
					<DetailsHeaderMobile
						title={metadata.title}
						originalTitle={metadata.originalTitle}
						posterId={primary?.id}
						posterUpdatedAt={primary?.updatedAt}
						avgScore={metadata.rating.avgScore}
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

					<div className="w-full min-w-0 lg:w-auto lg:max-w-2xl xl:max-w-3xl 2xl:max-w-4xl">
						<DetailsHeaderDesktopTitle
							title={metadata.title}
							originalTitle={metadata.originalTitle}
							year={year}
							genres={metadata.genres}
							metadataId={metadata.id}
						/>

						<div className="mb-8 flex flex-wrap items-center gap-3">
							<DetailsPlayButton suggestion={view?.smartPlay} decision={actions?.play} />
							<DetailsWatchlistButton metadataId={metadata.id} />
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
								onRefreshImages={refreshImages}
								onIdentifyOpen={() => setIdentifyOpen(true)}
								onCopyId={() => {
									detach(handleCopyId());
								}}
							/>
						</div>

						{metadata.type === "tv_show" && (
							<div className="mb-8">
								<DetailsSeriesProgress metadataId={metadata.id} />
							</div>
						)}

						{/* Mobile: user rating under the actions (desktop: under the poster) */}
						<div className="mb-8 lg:hidden">
							<DetailsUserRating metadataId={metadata.id} />
						</div>

						<div className="max-w-3xl 2xl:max-w-4xl">
							<div className="mb-4">
								<SectionHeading title={m.admin_metadata_plot_description()} />
							</div>
							<SpoilerText
								key={metadata.id}
								text={metadata.overview}
								watched={titleWatched}
								fallback={m.web_metadata_overview_no_description()}
								className="text-muted-foreground text-base leading-relaxed lg:text-lg 2xl:text-xl"
							/>
						</div>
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
