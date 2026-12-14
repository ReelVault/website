import type { MetadataCardMetadata } from "@/client/utils/fields";
import { AppEmptyState } from "@/components/app-states";
import { MetadataCard } from "@/components/cards/metadata-card";
import { MetadataCardActionsProvider } from "@/components/cards/metadata-card-actions-provider";
import { LazyRender } from "@/components/lazy-render";
import { m } from "@/paraglide/messages";

export type PersonMetadataItem = MetadataCardMetadata;

export function PersonFilmographyList({ metadataList }: { metadataList: PersonMetadataItem[] }) {
	if (metadataList.length === 0) {
		return <AppEmptyState title={m.web_no_related_titles()} />;
	}

	return (
		<MetadataCardActionsProvider>
			<div className="poster-shelf">
				{metadataList.map((item) => (
					<LazyRender key={item.id} minHeight={320} rootMargin="350px 0px" className="flex min-w-0 justify-center">
						{() => <MetadataCard metadata={item} fluid />}
					</LazyRender>
				))}
			</div>
		</MetadataCardActionsProvider>
	);
}
