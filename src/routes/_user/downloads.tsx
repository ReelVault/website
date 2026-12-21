import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { downloadsListParamsFromSearch, type DownloadsPageSearch, downloadsPageSearchValidator } from "@/types/search-params";

const DownloadsPage = lazyRouteComponent(() => import("@/pages/user/downloads/downloads-page"));

export const Route = createFileRoute("/_user/downloads")({
	validateSearch: downloadsPageSearchValidator,
	loader: ({ context: { queryClient }, location }) => {
		detach(async () => {
			const { userDownloadsQueryOptions } = await import("@/client/hooks/use-downloads");
			const search: DownloadsPageSearch = downloadsPageSearchValidator(location.search);

			await queryClient.query(userDownloadsQueryOptions(downloadsListParamsFromSearch(search)));
		});
	},
	component: DownloadsPage,
});
