import type { MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import { useState } from "react";
import { useRefreshMetadata, useRefreshMetadataImages } from "@/client/hooks/use-admin-metadata";
import { useMediaFilesByMetadata } from "@/client/hooks/use-media";
import { useDetailsView } from "@/client/hooks/use-metadata-queries";
import { useBackdropBlur } from "@/client/hooks/use-web-display-preferences";
import { SectionHeading } from "@/components/section-heading";
import { SimpleAnimation } from "@/components/simple-animation";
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
import { DetailsHeaderSpecs } from "../components/details-header-specs";
import { extractDirectors, extractStudios } from "../components/details-header-utils";
import { DetailsPlayButton } from "../components/details-play-button";
import { DetailsRatingSources } from "../components/details-rating-sources";
import { DetailsSeriesProgress } from "../components/details-series-progress";
import { DetailsUserRating } from "../components/details-user-rating";
import { DetailsWatchlistButton } from "../components/details-watchlist-button";

const handleCopyLink = async () => {
	await copyToClipboard(window.location.href, m.components_collection_card_title_link());
};

export default function DetailsHeader({
	metadata,
}: {
	metadata: RequireFields<
		MetadataWithRelation,
		"id,originalTitle,type,title,overview,releaseDate,rating,genres.id,genres.name,images.imageType,images.data.id,images.data.updatedAt,crew.job,crew.data.id,crew.data.name,companies.id,companies.name,providers.id,providers.name,providers.externalId,providers.type,keywords.id,keywords.name"
	>;
}) {
	const [identifyOpen, setIdentifyOpen] = useState(false);
	const [downloadOpen, setDownloadOpen] = useState(false);
	const refreshMetadataMutation = useRefreshMetadata();
	const refreshImagesMutation = useRefreshMetadataImages();

	// Smart play and the server-owned action decisions come with the details payload.
	const { data: view } = useDetailsView(metadata.id);
	const playableMediaFileId = view?.smartPlay?.mediaFileId;
	const actions = view?.actions;
	const titleWatched = isTitleWatched({ isWatched: view?.userState.isWatched, status: view?.userState.progress?.status });

	// The media-files query is already cached by the versions badge, so the
	// probed stream fields cost no extra request here.
	const { data: mediaFiles = [] } = useMediaFilesByMetadata(metadata.id);
	const technicalFile = mediaFiles.find((file) => file.isDefault && !file.episodeId) ?? mediaFiles.find((file) => !file.episodeId);

	const blurred = useBackdropBlur();
	const backdrop = getMetadataBackdrop(metadata);
	const primary = getMetadataPoster(metadata);
	const year = getYearFromDate(metadata.releaseDate);

	const directors = extractDirectors(metadata.crew);
	const studios = extractStudios(metadata.companies);

	const handleCopyId = async () => {
		await copyToClipboard(metadata.id, m.components_copy_metadata_id());
	};

	return (
		<div className="relative lg:min-h-[80vh]">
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
					className="object-cover"
				/>
				<div className="from-background/90 via-background/70 to-background absolute inset-0 bg-linear-to-b" />
				<div className="from-background to-background/30 absolute inset-0 bg-linear-to-r via-transparent" />
			</div>

			<div className="cinema-shell pb-12">
				<div className="flex flex-col gap-8 lg:flex-row lg:gap-16">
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

					<SimpleAnimation direction="right" delay={100} className="flex-1">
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
								onRefreshMetadata={() => refreshMetadataMutation.mutate(metadata.id)}
								onRefreshImages={() => refreshImagesMutation.mutate(metadata.id)}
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

						<div className="max-w-3xl">
							<div className="mb-4">
								<SectionHeading title={m.admin_metadata_plot_description()} />
							</div>
							<SpoilerText
								key={metadata.id}
								text={metadata.overview}
								watched={titleWatched}
								fallback={m.web_metadata_overview_no_description()}
								className="text-muted-foreground text-sm leading-relaxed sm:text-base"
							/>
						</div>

						<DetailsHeaderSpecs
							directors={directors}
							studios={studios}
							keywords={metadata.keywords}
							providers={metadata.providers}
							mediaType={metadata.type === "tv_show" ? "tv_show" : "movie"}
							technical={technicalFile}
						/>

						<DetailsRatingSources rating={metadata.rating} />
					</SimpleAnimation>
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
