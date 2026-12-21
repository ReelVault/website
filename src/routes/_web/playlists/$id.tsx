import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";

const PlaylistDetailPage = lazyRouteComponent(() => import("@/pages/web/playlists/playlist-by-id-page"));

export const Route = createFileRoute("/_web/playlists/$id")({
	loader: ({ context: { queryClient }, params: { id } }) => {
		detach(async () => {
			const { playlistItemsQueryOptions, playlistQueryOptions } = await import("@/client/hooks/use-playlists");

			await Promise.all([queryClient.query(playlistQueryOptions(id)), queryClient.query(playlistItemsQueryOptions(id))]);
		});
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { id } = Route.useParams();

	return <PlaylistDetailPage id={id} />;
}
