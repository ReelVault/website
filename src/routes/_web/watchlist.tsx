import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { validateWatchlistSearch } from "@/routes/-watchlist-search";

const WatchlistPage = lazyRouteComponent(() => import("@/pages/web/watchlist/watchlist-page"));

export const Route = createFileRoute("/_web/watchlist")({
	validateSearch: validateWatchlistSearch,
	loader: ({ context: { queryClient }, location }) => {
		detach(async () => {
			const { watchlistQueryOptions } = await import("@/client/hooks/use-watchlist");

			await queryClient.query({ ...watchlistQueryOptions(validateWatchlistSearch(location.search)), staleTime: "static" });
		});
	},
	component: WatchlistPage,
});
