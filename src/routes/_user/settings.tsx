import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const SettingsLayout = lazyRouteComponent(() => import("@/pages/user/settings/settings-layout"));

export const Route = createFileRoute("/_user/settings")({
	component: SettingsLayout,
});
