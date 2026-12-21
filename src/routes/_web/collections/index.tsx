import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { validateCollectionsSearch } from "@/routes/-collections-search";

const CollectionsPage = lazyRouteComponent(() => import("@/pages/web/collections/collections-page"));

export const Route = createFileRoute("/_web/collections/")({
	validateSearch: validateCollectionsSearch,
	loader: ({ context: { queryClient }, location }) => {
		detach(async () => {
			const { collectionsPageQueryOptions } = await import("@/client/hooks/use-collections");

			await queryClient.query(collectionsPageQueryOptions(validateCollectionsSearch(location.search)));
		});
	},
	component: CollectionsPage,
});
