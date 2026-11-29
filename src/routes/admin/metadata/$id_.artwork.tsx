import { createFileRoute } from "@tanstack/react-router";
import { lazyRouteComponent } from "@/lib/lazy-route-component";

const AdminMetadataArtworkPage = lazyRouteComponent(() => import("@/pages/admin/metadata/$id/artwork-page"));

export const Route = createFileRoute("/admin/metadata/$id_/artwork")({
	component: AdminMetadataArtworkPage,
});
