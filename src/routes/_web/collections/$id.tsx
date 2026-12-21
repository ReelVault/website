import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";

const CollectionDetailPage = lazyRouteComponent(() => import("@/pages/web/collections/collection-by-id-page"));

export const Route = createFileRoute("/_web/collections/$id")({
	loader: ({ context: { queryClient }, params: { id } }) => {
		detach(async () => {
			const [{ collectionDetailsQueryOptions }, { COLLECTION_ITEMS_SORT }, { metadataCollectionQueryOptions }] = await Promise.all([
				import("@/client/hooks/use-collections"),
				import("@reelvault/sdk/common/collection.constants"),
				import("@/client/hooks/use-metadata-queries"),
			]);

			// Items are keyed by the collection's sort mode, so the details answer first and the items
			// prefetch uses the real key — a guessed default-sort fetch would be discarded and refetched.
			const details = await queryClient.query({ ...collectionDetailsQueryOptions(id), staleTime: "static" });
			await queryClient.query({
				...metadataCollectionQueryOptions(id, COLLECTION_ITEMS_SORT[details.sortMode]),
				staleTime: "static",
			});
		});
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { id } = Route.useParams();

	return <CollectionDetailPage id={id} />;
}
