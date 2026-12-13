import type { MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import { useMediaFilesByMetadata, useMediaFileTechnical } from "@/client/hooks/use-media";
import { useDetailsMetadata } from "@/client/hooks/use-metadata-queries";
import type { detailsMetadataFields } from "@/client/utils/fields";
import { SectionHeading } from "@/components/section-heading";
import { SpoilerText } from "@/components/spoiler-text";
import { m } from "@/paraglide/messages";
import { isTitleWatched } from "@/utils/spoiler-free";
import { DetailsHeaderSpecs } from "../components/details-header-specs";
import { extractDirectors, extractStudios } from "../components/details-header-utils";
import { DetailsRatingSources } from "../components/details-rating-sources";

type DetailsMetadata = RequireFields<MetadataWithRelation, typeof detailsMetadataFields>;

/** Overview tab: the plot only. Directors and studios are in the Details tab. */
export function DetailsSummary({ metadata }: { metadata: DetailsMetadata }) {
	// Spoiler state rides the hero row's included `state` (server watch status).
	const { data: hero } = useDetailsMetadata(metadata.id);
	const titleWatched = isTitleWatched({ status: hero?.state?.status });

	return (
		<div className="flex max-w-3xl flex-col gap-4 2xl:max-w-4xl">
			<SectionHeading title={m.admin_metadata_plot_description()} />
			<SpoilerText
				key={metadata.id}
				text={metadata.overview}
				watched={titleWatched}
				fallback={m.web_metadata_overview_no_description()}
				className="text-muted-foreground text-base leading-relaxed lg:text-lg"
			/>
		</div>
	);
}

/** Details tab: directors, companies, media specs, providers and keywords. */
export function DetailsInfo({ metadata }: { metadata: DetailsMetadata }) {
	// The media-files list is already cached by the versions badge; stream specs for its default
	// root file come from one-file technical query instead of shipping every file's streams.
	const { data: mediaFiles = [] } = useMediaFilesByMetadata(metadata.id);
	const technicalFile = mediaFiles.find((file) => file.isDefault && !file.episodeId) ?? mediaFiles.find((file) => !file.episodeId);
	const { data: technical } = useMediaFileTechnical(technicalFile?.id);

	return (
		<DetailsHeaderSpecs
			directors={extractDirectors(metadata.crew)}
			studios={extractStudios(metadata.companies)}
			keywords={metadata.keywords}
			providers={metadata.providers}
			mediaType={metadata.type === "tv_show" ? "tv_show" : "movie"}
			technical={technical}
		/>
	);
}

/** Ratings tab: every provider score the details payload sends. */
export function DetailsRatings({ metadata }: { metadata: DetailsMetadata }) {
	return <DetailsRatingSources rating={metadata.rating} />;
}
