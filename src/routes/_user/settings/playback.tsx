import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const SettingsPlaybackPage = lazyRouteComponent(() => import("@/pages/user/settings/pages/settings-playback-page"));

export const Route = createFileRoute("/_user/settings/playback")({
	component: SettingsPlaybackPage,
});
