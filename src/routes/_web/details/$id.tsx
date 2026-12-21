import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";

const DetailsPage = lazyRouteComponent(() => import("@/pages/web/details/details-page"));

export const Route = createFileRoute("/_web/details/$id")({
	loader: ({ context: { queryClient }, params: { id } }) => {
		detach(async () => {
			// Prefetch the hero row (metadata + state + actions) on navigation intent; the sections'
			// own queries start when their sections mount.
			const { detailsMetadataQueryOptions } = await import("@/client/hooks/use-metadata-queries");

			await queryClient.query(detailsMetadataQueryOptions(id));
		});
	},
	component: DetailsPage,
});
