import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const SettingsDangerPage = lazyRouteComponent(() => import("@/pages/user/settings/pages/settings-danger-page"));

export const Route = createFileRoute("/_user/settings/danger")({
	component: SettingsDangerPage,
});
