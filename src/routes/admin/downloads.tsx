import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";

const AdminDownloadsPage = lazyRouteComponent(() => import("@/pages/admin/downloads/downloads-page"));

export const Route = createFileRoute("/admin/downloads")({
	loader: ({ context: { queryClient } }) => {
		detach(async () => {
			const { adminDownloadJobsQueryOptions } = await import("@/client/hooks/use-downloads");

			await queryClient.query(adminDownloadJobsQueryOptions({ page: 1 }));
		});
	},
	component: AdminDownloadsPage,
});
