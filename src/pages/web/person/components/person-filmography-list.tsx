import type { MetadataWithRelation, SelectFields } from "@reelvault/sdk";
import type { metadataCardFields } from "@/client/utils/fields";
import { AppEmptyState } from "@/components/app-states";
import { MetadataCard } from "@/components/cards/metadata-card";
import { LazyRender } from "@/components/lazy-render";
import { m } from "@/paraglide/messages";

type PersonMetadataItem = SelectFields<MetadataWithRelation, typeof metadataCardFields>;

export function PersonFilmographyList({ metadataList }: { metadataList: PersonMetadataItem[] }) {
	if (metadataList.length === 0) {
		return <AppEmptyState title={m.web_no_related_titles()} />;
	}

	return (
		<div className="poster-shelf xl:grid-cols-4">
			{metadataList.map((item) => (
				<LazyRender key={item.id} minHeight={320} rootMargin="350px 0px" className="flex min-w-0 justify-center">
					{() => <MetadataCard metadata={item} fluid />}
				</LazyRender>
			))}
		</div>
	);
}
