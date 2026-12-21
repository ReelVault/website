import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const PluginUploadPage = lazyRouteComponent(() => import("@/pages/admin/plugins/plugin-upload-page"));

export const Route = createFileRoute("/admin/plugins/upload")({
	component: PluginUploadPage,
});
