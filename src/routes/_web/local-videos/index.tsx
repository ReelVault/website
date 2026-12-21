import { createFileRoute, redirect } from "@tanstack/react-router";

import { librariesQueryOptions } from "@/client/library-queries";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { validateLibrarySearch } from "@/routes/-library-search";

const LocalVideosPage = lazyRouteComponent(() => import("@/pages/web/_libraries/local-videos/local-videos-page"));

export const Route = createFileRoute("/_web/local-videos/")({
	validateSearch: validateLibrarySearch,
	beforeLoad: async ({ context: { queryClient }, search }) => {
		const res = await queryClient.query({ ...librariesQueryOptions("local_videos"), staleTime: "static" });
		const first = res.data[0];
		if (first?.id) {
			redirect({ to: "/local-videos/$id", params: { id: first.id }, search, replace: true, throw: true });
		}
	},
	component: LocalVideosPage,
});
