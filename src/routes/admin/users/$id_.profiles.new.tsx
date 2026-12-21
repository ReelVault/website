import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const ProfileCreatePage = lazyRouteComponent(() => import("@/pages/admin/users/$id/profile-create-page"));

export const Route = createFileRoute("/admin/users/$id_/profiles/new")({
	component: ProfileCreatePage,
});
