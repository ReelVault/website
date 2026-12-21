import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";

const DiscoveryPage = lazyRouteComponent(() => import("@/pages/web/discovery/discovery-page"));

export const Route = createFileRoute("/_web/discovery")({
	loader: ({ context: { queryClient } }) => {
		detach(async () => {
			const { discoveryShelfQueryOptions } = await import("@/client/hooks/use-discovery");

			// The first screen only: the shelves below it load once these answer.
			await Promise.allSettled(
				(["recommendations", "recommendedMovies", "recommendedShows"] as const).map(
					async (shelf) => await queryClient.query({ ...discoveryShelfQueryOptions(shelf), staleTime: "static" }),
				),
			);
		});
	},
	component: DiscoveryPage,
});
