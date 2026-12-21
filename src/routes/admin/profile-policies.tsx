import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const AdminProfilePoliciesPage = lazyRouteComponent(() => import("@/pages/admin/profile-policies/profile-policies-page"));

export const Route = createFileRoute("/admin/profile-policies")({
	component: AdminProfilePoliciesPage,
});
