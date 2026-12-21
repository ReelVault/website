import type { ResourceActions } from "@reelvault/sdk";
import { lazy, Suspense } from "react";

import type { useDetailsViewPreferences } from "@/client/hooks/use-details-view-preferences";
import { type useDetailsMetadata, useMetadataCast } from "@/client/hooks/use-metadata-queries";
import { AppErrorState } from "@/components/app-states";
import { PosterRowSkeleton } from "@/components/cards/poster-row";
import { LazyRender } from "@/components/lazy-render";
import { QuerySection } from "@/components/query-section";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { PluginTabHost } from "@/plugin-host/tab-host.lazy";
import { isDetailsSectionVisible } from "@/utils/details-view-preferences";

import { DetailsSection } from "./components/details-section";

type Metadata = NonNullable<ReturnType<typeof useDetailsMetadata>["data"]>;
type Layout = ReturnType<typeof useDetailsViewPreferences>;

// Below-fold sections — LazyRender guards mounting, lazy() also guards the code (chunk).
// Fallback = null: the section is outside the viewport, nothing invisible flickers.
const LazyDetailsCollections = lazy(async () => {
	const mod = await import("./sections/details-collections");

	return { default: mod.DetailsCollections };
});
const LazyDetailsFiles = lazy(async () => {
	const mod = await import("./sections/details-files");

	return { default: mod.DetailsFiles };
});
const LazyDetailsSeasons = lazy(async () => {
	const mod = await import("./sections/details-seasons");

	return { default: mod.DetailsSeasons };
});
const LazySmartDownloads = lazy(async () => {
	const mod = await import("@/components/smart-downloads-section");

	return { default: mod.SmartDownloadsSection };
});
const LazyDetailsHistory = lazy(async () => {
	const mod = await import("./sections/details-history");

	return { default: mod.DetailsHistory };
});
const LazyDetailsCast = lazy(async () => {
	const mod = await import("./sections/details-cast");

	return { default: mod.DetailsCast };
});
const LazyDetailsRelated = lazy(async () => {
	const mod = await import("./sections/details-related");

	return { default: mod.DetailsRelated };
});
const LazyDetailsSimilarByActor = lazy(async () => {
	const mod = await import("./sections/details-more-like");

	return { default: mod.DetailsSimilarByActor };
});

type Cast = NonNullable<ReturnType<typeof useMetadataCast>["data"]>;

function leadingActors(cast: Cast): Cast {
	const actors: Cast = [];
	for (const person of cast) {
		if (person.role === "Acting") {
			actors.push(person);
			if (actors.length === 3) break;
		}
	}

	return actors;
}

/** The cast list, requested only once its section is about to scroll into view. */
function CastSection({ metadataId }: { metadataId: string }) {
	const { data: cast, isPending, isError, error, refetch } = useMetadataCast(metadataId);

	return (
		<QuerySection
			data={cast}
			isPending={isPending}
			isError={isError}
			error={error}
			onRetry={() => detach(refetch())}
			isEmpty={(loadedCast) => loadedCast.length === 0}
			loading={
				<DetailsSection title={m.web_cast_crew()}>
					<PosterRowSkeleton label={m.components_states_loading()} />
				</DetailsSection>
			}
			errorSlot={
				<DetailsSection title={m.web_cast_crew()}>
					<AppErrorState
						title={m.web_cast_fetch_failed()}
						description={m.web_check_connection()}
						error={error}
						onRetry={() => detach(refetch())}
					/>
				</DetailsSection>
			}
		>
			{(loadedCast) => (
				<Suspense fallback={null}>
					<LazyDetailsCast cast={loadedCast} />
				</Suspense>
			)}
		</QuerySection>
	);
}

/** One "more with this actor" shelf per leading actor; shares the cast request of the cast section, whose section shows the one refresh note for it when that section is visible. */
function ActorShelves({ metadataId, showRefreshNote }: { metadataId: string; showRefreshNote: boolean }) {
	const { data: cast, isPending, isError, error, refetch } = useMetadataCast(metadataId);

	return (
		<QuerySection
			data={cast}
			isPending={isPending}
			isError={isError}
			error={error}
			onRetry={() => detach(refetch())}
			refreshNote={showRefreshNote}
			errorTitle={m.web_cast_fetch_failed()}
			errorDescription={m.web_check_connection()}
			isEmpty={(loadedCast) => leadingActors(loadedCast).length === 0}
			loading={<PosterRowSkeleton label={m.components_states_loading()} />}
		>
			{(loadedCast) =>
				leadingActors(loadedCast).map((actor) => (
					<LazyRender key={actor.data?.id} minHeight={320} rootMargin="400px 0px">
						{() => (
							<Suspense fallback={null}>
								<LazyDetailsSimilarByActor actor={actor} currentMetadataId={metadataId} />
							</Suspense>
						)}
					</LazyRender>
				))
			}
		</QuerySection>
	);
}

export function DetailsSections({
	metadata,
	id,
	layout,
	actions,
}: {
	metadata: Metadata;
	id: string;
	layout: Layout;
	actions?: ResourceActions;
}) {
	return (
		<div className="cinema-canvas flex flex-col gap-12 pt-12 lg:gap-20">
			<LazyRender minHeight={260} rootMargin="400px 0px">
				{() => (
					<Suspense fallback={null}>
						<LazyDetailsCollections collections={metadata.collections ?? []} metadataId={id} />
					</Suspense>
				)}
			</LazyRender>

			{isDetailsSectionVisible(layout, "technicalInfo") && metadata.type === "movie" && (
				<LazyRender minHeight={200} rootMargin="400px 0px">
					{() => (
						<Suspense fallback={null}>
							<LazyDetailsFiles metadataId={metadata.id} actions={actions} />
						</Suspense>
					)}
				</LazyRender>
			)}

			{isDetailsSectionVisible(layout, "seasons") && metadata.type === "tv_show" && (
				<LazyRender minHeight={350} rootMargin="400px 0px">
					{() => (
						<Suspense fallback={null}>
							{/* key: remount on title change so stored/picked season state resets. */}
							<LazyDetailsSeasons key={metadata.id} metadataId={metadata.id} actions={actions} />
						</Suspense>
					)}
				</LazyRender>
			)}

			{metadata.type === "tv_show" && (
				<LazyRender minHeight={240} rootMargin="400px 0px">
					{() => (
						<Suspense fallback={null}>
							<LazySmartDownloads metadataId={metadata.id} />
						</Suspense>
					)}
				</LazyRender>
			)}

			{isDetailsSectionVisible(layout, "history") && (
				<LazyRender minHeight={240} rootMargin="400px 0px">
					{() => (
						<Suspense fallback={null}>
							<LazyDetailsHistory metadataId={metadata.id} isSeries={metadata.type === "tv_show"} />
						</Suspense>
					)}
				</LazyRender>
			)}

			{isDetailsSectionVisible(layout, "cast") && (
				<LazyRender minHeight={240} rootMargin="400px 0px">
					{() => <CastSection metadataId={id} />}
				</LazyRender>
			)}

			{isDetailsSectionVisible(layout, "similar") && (
				<LazyRender minHeight={350} rootMargin="400px 0px">
					{() => (
						<Suspense fallback={null}>
							<LazyDetailsRelated metadataId={id} />
						</Suspense>
					)}
				</LazyRender>
			)}

			{isDetailsSectionVisible(layout, "similar") && (
				<LazyRender minHeight={320} rootMargin="400px 0px">
					{() => <ActorShelves metadataId={id} showRefreshNote={!isDetailsSectionVisible(layout, "cast")} />}
				</LazyRender>
			)}

			{/* PLUGIN TABS (host details) — renders nothing when there is no contribution */}
			<PluginTabHost host="details" params={{ metadataId: id }} />
		</div>
	);
}
