import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { parsePageParam } from "@/routes/-search-params";

const AdminPeoplePage = lazyRouteComponent(() => import("@/pages/admin/people/people-page"));

// zod-free validateSearch — see src/routes/admin/users/index.tsx.
interface AdminPeopleSearch {
	q?: string;
	page?: number;
}

function adminPeopleSearchValidator(search: Record<string, unknown>): AdminPeopleSearch {
	return {
		q: typeof search.q === "string" && search.q !== "" ? search.q : undefined,
		page: parsePageParam(search.page, { pageSize: 48 }),
	};
}

export const Route = createFileRoute("/admin/people")({
	validateSearch: adminPeopleSearchValidator,
	component: AdminPeoplePage,
});
