import type { Collection, RequireFields } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";

import { useMetadataCollection } from "@/client/hooks/use-metadata-queries";
import { AppErrorState } from "@/components/app-states";
import { CollectionCard } from "@/components/cards/collection-card";
import { PosterRowSkeleton } from "@/components/cards/poster-row";
import { QuerySection } from "@/components/query-section";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { DetailsCarousel } from "../components/details-carousel";
import { DetailsSection } from "../components/details-section";

export function DetailsCollections({
	metadataId,
	collections,
}: {
	metadataId: string;
	collections: Array<RequireFields<Collection, "id">>;
}) {
	const collection = collections[0];
	const { data: results, isPending, isError, error, refetch } = useMetadataCollection(collection?.id);

	if (collections.length === 0 || !collection) return null;

	return (
		<QuerySection
			data={results}
			isPending={isPending}
			isError={isError}
			error={error}
			onRetry={() => detach(refetch())}
			isEmpty={(page) => page.data.length <= 1}
			loading={
				<DetailsSection title={m.web_series_collection_section()}>
					<PosterRowSkeleton label={m.components_states_loading()} />
				</DetailsSection>
			}
			errorSlot={
				<DetailsSection title={m.web_series_collection_section()}>
					<AppErrorState title={m.web_collection_fetch_failed()} onRetry={() => detach(refetch())} />
				</DetailsSection>
			}
		>
			{(page) => {
				const currentIndex = page.data.findIndex((item) => item.id === metadataId);

				return (
					<DetailsSection
						title={m.web_series_collection_section()}
						action={
							<Button nativeButton={false} render={<Link to="/collections/$id" params={{ id: collection.id }} />}>
								{m.web_go_to_collection()}
							</Button>
						}
					>
						<DetailsCarousel
							label={m.web_series_collection_section()}
							initialIndex={currentIndex >= 0 ? currentIndex : undefined}
							items={page.data.map((item, index: number) => {
								const isCurrent = item.id === metadataId;

								return {
									key: item.id,
									children: (
										<div
											className={cn(
												"relative p-4 transition-[opacity,transform] duration-300",
												isCurrent ? "z-10 scale-105" : "opacity-80 hover:opacity-100 pointer-coarse:opacity-100",
											)}
										>
											<div className="mb-6 max-w-125">
												<CollectionCard metadata={item} highlight={isCurrent} />
											</div>

											<div className="flex flex-col items-center">
												<div className={cn("h-2 w-2 rounded-full transition-colors", isCurrent ? "bg-primary scale-150" : "bg-border")} />
												<div
													className={cn(
														"h-8 w-px transition-colors",
														isCurrent ? "from-primary bg-linear-to-b to-transparent" : "bg-border",
													)}
												/>
												<div
													className={cn(
														"mt-2 flex h-8 w-8 items-center justify-center rounded-lg text-sm font-medium transition-colors",
														isCurrent ? "bg-primary text-primary-foreground" : "text-muted-foreground",
													)}
												>
													{index + 1}
												</div>
											</div>
										</div>
									),
								};
							})}
						/>
					</DetailsSection>
				);
			}}
		</QuerySection>
	);
}
