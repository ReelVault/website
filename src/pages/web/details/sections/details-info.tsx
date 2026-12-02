import type { MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import { useMediaFilesByMetadata } from "@/client/hooks/use-media";
import type { detailsViewFields } from "@/client/utils/fields";
import { SectionHeading } from "@/components/section-heading";
import { m } from "@/paraglide/messages";
import { DetailsHeaderSpecs } from "../components/details-header-specs";
import { extractDirectors, extractStudios } from "../components/details-header-utils";
import { DetailsRatingSources } from "../components/details-rating-sources";

/** Below-the-hero facts: directors, companies, keywords, media specs, providers and ratings. */
export function DetailsInfo({ metadata }: { metadata: RequireFields<MetadataWithRelation, typeof detailsViewFields> }) {
	// The media-files query is already cached by the versions badge, so the
	// probed stream fields cost no extra request here.
	const { data: mediaFiles = [] } = useMediaFilesByMetadata(metadata.id);
	const technicalFile = mediaFiles.find((file) => file.isDefault && !file.episodeId) ?? mediaFiles.find((file) => !file.episodeId);

	const directors = extractDirectors(metadata.crew);
	const studios = extractStudios(metadata.companies);

	return (
		<section className="flex flex-col gap-6">
			<SectionHeading title={m.common_details()} />
			<DetailsHeaderSpecs
				directors={directors}
				studios={studios}
				keywords={metadata.keywords}
				providers={metadata.providers}
				mediaType={metadata.type === "tv_show" ? "tv_show" : "movie"}
				technical={technicalFile}
			/>
			<DetailsRatingSources rating={metadata.rating} />
		</section>
	);
}
