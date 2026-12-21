import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const SettingsGeneralPage = lazyRouteComponent(() => import("@/pages/user/settings/pages/settings-general-page"));

export const Route = createFileRoute("/_user/settings/general")({
	component: SettingsGeneralPage,
});
