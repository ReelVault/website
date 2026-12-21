import { useLocation } from "@tanstack/react-router";

import { RequireAuth } from "@/components/auth/require-auth";
import { MainLandmarkScope } from "@/components/router/main-landmark-scope";
import { SkipLink } from "@/components/skip-link";
import { usePageTitle } from "@/hooks/use-page-title";

import { isUserNavItemActive, USER_NAV_ITEMS } from "./components/sidebar/user-sidebar-items";
import { UserSidebar } from "./components/user-sidebar";

/** Page-title leaf: subscribes to the active nav label only, so location publishes that keep the label bail out. */
function UserPageTitleLeaf() {
	const label = useLocation({
		select: (location) => USER_NAV_ITEMS.find((item) => isUserNavItemActive(location.pathname, item.href))?.label,
	});
	usePageTitle(label);
	return null;
}

export default function UserLayout({ children }: { children: React.ReactNode }) {
	return (
		<>
			<UserPageTitleLeaf />
			<RequireAuth requireProfile>
				<SkipLink />
				<div className="bg-background min-h-screen">
					<UserSidebar />
					<div className="min-h-screen lg:pl-64">
						{/* No fixed navbar on account pages: a short top offset instead of .cinema-page's navbar clearance. */}
						<div className="relative min-h-screen overflow-x-clip pt-[calc(2rem+var(--announcement-height))] pb-28 lg:pt-[calc(3rem+var(--announcement-height))] lg:pb-16">
							{/* The same full-width workspace gutters as the admin panel: each page lays out its own grids, and text blocks cap their own measure. */}
							<main id="main-content" tabIndex={-1} className="relative w-full">
								<MainLandmarkScope>
									<div className="cinema-workspace">{children}</div>
								</MainLandmarkScope>
							</main>
						</div>
					</div>
				</div>
			</RequireAuth>
		</>
	);
}
