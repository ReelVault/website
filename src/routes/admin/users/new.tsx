import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const UserCreatePage = lazyRouteComponent(() => import("@/pages/admin/users/user-create-page"));

export const Route = createFileRoute("/admin/users/new")({
	component: UserCreatePage,
});
