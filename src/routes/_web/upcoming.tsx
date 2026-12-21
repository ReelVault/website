import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { resolveUpcomingRange, UPCOMING_PAGE_SIZE, upcomingSearchValidator } from "@/types/upcoming-search";

const UpcomingPage = lazyRouteComponent(() => import("@/pages/web/upcoming/upcoming-page"));

export const Route = createFileRoute("/_web/upcoming")({
	validateSearch: upcomingSearchValidator,
	loader: ({ context: { queryClient }, location }) => {
		detach(async () => {
			const { upcomingQueryOptions } = await import("@/client/hooks/use-upcoming");
			const search = upcomingSearchValidator(location.search);
			const range = resolveUpcomingRange(search);

			await queryClient.query({
				...upcomingQueryOptions({ ...range, ...search, limit: UPCOMING_PAGE_SIZE }),
				staleTime: "static",
			});
		});
	},
	component: UpcomingPage,
});
