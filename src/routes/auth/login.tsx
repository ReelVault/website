import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { loginSearchValidator } from "@/types/search-params";

const LoginPage = lazyRouteComponent(() => import("@/pages/auth/login/login-page"));

export const Route = createFileRoute("/auth/login")({
	component: LoginPage,
	validateSearch: loginSearchValidator,
});
