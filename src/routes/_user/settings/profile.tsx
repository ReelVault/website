import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const SettingsProfilePage = lazyRouteComponent(() => import("@/pages/user/settings/pages/settings-profile-page"));

export const Route = createFileRoute("/_user/settings/profile")({
	component: SettingsProfilePage,
});
