import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";

const PlaylistsPage = lazyRouteComponent(() => import("@/pages/web/playlists/playlists-page"));

export const Route = createFileRoute("/_web/playlists/")({
	loader: ({ context: { queryClient } }) => {
		detach(async () => {
			const { playlistsQueryOptions } = await import("@/client/hooks/use-playlists");

			await queryClient.query(playlistsQueryOptions);
		});
	},
	component: PlaylistsPage,
});
