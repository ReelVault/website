import { COLLECTION_ITEMS_SORT } from "@reelvault/sdk/common/collection.constants";
import { Layers } from "lucide-react";
import type { ReactNode } from "react";

import { useCollectionDetails } from "@/client/hooks/use-collections";
import { usePlaybackSuggestion } from "@/client/hooks/use-me-playback";
import { useMetadataCollection } from "@/client/hooks/use-metadata-queries";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { CollectionByIdSkeleton, CollectionTimelineSkeleton } from "./components/collection-by-id-skeleton";
import { CollectionHero } from "./sections/collection-hero";
import { CollectionTimeline } from "./sections/collection-timeline";

export default function CollectionByIdPage({ id = "" }: { id?: string }) {
	const collectionDetailsQuery = useCollectionDetails(id);
	const collection = collectionDetailsQuery.data;
	usePageTitle(collection?.name);
	const sortMode = collection?.sortMode ?? "release_date";
	// Items are keyed by the collection's real sort mode, so they start only once the details have named it —
	// never under a guessed default sort that would be fetched again under the right key.
	const collectionQuery = useMetadataCollection(id, COLLECTION_ITEMS_SORT[sortMode], {
		enabled: collectionDetailsQuery.data !== undefined,
	});
	const items = collectionQuery.data?.data ?? [];

	const firstItem = items[0];
	const { data: streamData } = usePlaybackSuggestion(firstItem?.id ?? "");
	const playableMediaFileId = streamData?.suggestion?.mediaFileId;

	// The hero reads only the collection row; the timeline below loads behind its own gate.
	if (collectionDetailsQuery.isLoading) {
		return <CollectionByIdSkeleton />;
	}

	if (collectionDetailsQuery.isError && collectionDetailsQuery.data === undefined) {
		return (
			<main id="main-content" tabIndex={-1} className="cinema-page">
				<div className="cinema-canvas">
					<AppErrorState
						title={m.web_collection_fetch_failed()}
						description={m.web_check_connection()}
						onRetry={() => detach(Promise.all([collectionQuery.refetch(), collectionDetailsQuery.refetch()]))}
						className="max-w-xl"
					/>
				</div>
			</main>
		);
	}

	let timelineContent: ReactNode;
	if (collectionDetailsQuery.data !== undefined && collectionQuery.isPending) {
		timelineContent = <CollectionTimelineSkeleton />;
	} else if (collectionQuery.isError && collectionQuery.data === undefined) {
		timelineContent = (
			<AppErrorState
				title={m.web_collection_fetch_failed()}
				description={m.web_check_connection()}
				onRetry={() => detach(collectionQuery.refetch())}
				className="mx-auto max-w-xl"
			/>
		);
	} else if (items.length === 0) {
		timelineContent = <AppEmptyState icon={Layers} title={m.web_collection_no_titles()} className="mx-auto max-w-xl" />;
	} else {
		timelineContent = <CollectionTimeline items={items} />;
	}

	const collectionName = collectionDetailsQuery.data?.name ?? m.web_collection_fallback_name();
	// `GET /collections/:id` returns images under `include=images`; the collage wants
	// the poster variants with their version for cache busting.
	const posterImages = collectionDetailsQuery.data?.images.flatMap((image) =>
		image.imageType === "poster" && image.data ? [{ imageId: image.data.id, updatedAt: image.data.updatedAt }] : [],
	);

	return (
		<main id="main-content" tabIndex={-1} className="cinema-page pt-(--sticky-top) xl:pt-(--sticky-top)">
			<CollectionHero
				collectionName={collectionName}
				posterImages={posterImages}
				collectionId={id}
				playableMediaFileId={playableMediaFileId}
				firstItemId={firstItem?.id}
			/>

			{timelineContent}
		</main>
	);
}
