import { useParams } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { useDetailsViewPreferences } from "@/client/hooks/use-details-view-preferences";
import { useDetailsView } from "@/client/hooks/use-metadata-queries";
import { AppErrorState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { isDetailsSectionVisible } from "@/utils/details-view-preferences";
import { DetailsPageSkeleton } from "./components/details-page-skeleton";
import DetailsHeader from "./sections/details-header";

// Below-fold sections — LazyRender guards mounting, lazy() also guards the code (chunk).
// Fallback = null: the section is outside the viewport, nothing invisible flickers.
const LazyDetailsInfo = lazy(async () => {
	const mod = await import("./sections/details-info");

	return { default: mod.DetailsInfo };
});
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
const LazyPluginTabHost = lazy(async () => {
	const mod = await import("@/plugin-host/tab-host");

	return { default: mod.PluginTabHost };
});

export default function DetailsByIdPage() {
	const { id } = useParams({ from: "/_web/details/$id" });
	const detailsViewQuery = useDetailsView(id);
	const layout = useDetailsViewPreferences();
	usePageTitle(detailsViewQuery.data?.metadata.title);

	if (detailsViewQuery.isLoading) return <DetailsPageSkeleton />;

	if (detailsViewQuery.isError || !detailsViewQuery.data) {
		return (
			<div className="cinema-page">
				<div className="cinema-shell">
					<AppErrorState
						title={m.web_details_fetch_failed()}
						description={m.web_check_connection()}
						error={detailsViewQuery.error}
						onRetry={() => detach(detailsViewQuery.refetch())}
					/>
				</div>
			</div>
		);
	}

	const metadata = detailsViewQuery.data.metadata;

	const actorsToDisplay: NonNullable<typeof metadata.cast> = [];
	for (const p of metadata.cast) {
		if (p.role === "Acting") {
			actorsToDisplay.push(p);
			if (actorsToDisplay.length === 3) break;
		}
	}

	return (
		<div className="cinema-page">
			<DetailsHeader metadata={metadata} />

			<div className="cinema-canvas flex flex-col gap-16 pt-16 lg:gap-24">
				<LazyRender minHeight={320} rootMargin="400px 0px">
					{() => (
						<Suspense fallback={null}>
							<LazyDetailsInfo metadata={metadata} />
						</Suspense>
					)}
				</LazyRender>
				<LazyRender minHeight={260} rootMargin="400px 0px">
					{() => (
						<Suspense fallback={null}>
							<LazyDetailsCollections collections={metadata.collections} metadataId={id} />
						</Suspense>
					)}
				</LazyRender>

				{isDetailsSectionVisible(layout, "technicalInfo") && metadata.type === "movie" && (
					<LazyRender minHeight={200} rootMargin="400px 0px">
						{() => (
							<Suspense fallback={null}>
								<LazyDetailsFiles metadataId={metadata.id} />
							</Suspense>
						)}
					</LazyRender>
				)}

				{isDetailsSectionVisible(layout, "seasons") && metadata.type === "tv_show" && (
					<LazyRender minHeight={350} rootMargin="400px 0px">
						{() => (
							<Suspense fallback={null}>
								{/* key: remount on title change so stored/picked season state resets. */}
								<LazyDetailsSeasons key={metadata.id} metadataId={metadata.id} />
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
						{() => (
							<Suspense fallback={null}>
								<LazyDetailsCast cast={metadata.cast} />
							</Suspense>
						)}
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

				{isDetailsSectionVisible(layout, "similar") &&
					actorsToDisplay.map((actor) => (
						<LazyRender key={actor.data?.id} minHeight={320} rootMargin="400px 0px">
							{() => (
								<Suspense fallback={null}>
									<LazyDetailsSimilarByActor actor={actor} currentMetadataId={id} />
								</Suspense>
							)}
						</LazyRender>
					))}

				{/* PLUGIN TABS (host details) — renders nothing when there is no contribution */}
				<Suspense fallback={null}>
					<LazyPluginTabHost host="details" params={{ metadataId: id }} />
				</Suspense>
			</div>
		</div>
	);
}
