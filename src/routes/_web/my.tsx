import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const MyPage = lazyRouteComponent(() => import("@/pages/web/my/my-page"));

export const Route = createFileRoute("/_web/my")({
	component: MyPage,
});
