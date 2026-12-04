import { useLocation } from "@tanstack/react-router";
import { RequireAuth } from "@/components/auth/require-auth";
import { usePageTitle } from "@/hooks/use-page-title";
import { isUserNavItemActive, USER_NAV_ITEMS } from "./components/sidebar/user-sidebar-items";
import { UserSidebar } from "./components/user-sidebar";

export default function UserLayout({ children }: { children: React.ReactNode }) {
	const { pathname } = useLocation();
	const activeItem = USER_NAV_ITEMS.find((item) => isUserNavItemActive(pathname, item.href));
	usePageTitle(activeItem?.label);

	return (
		<RequireAuth requireProfile>
			<div className="bg-background min-h-screen">
				<UserSidebar />
				<div className="min-h-screen lg:pl-64">
					{/* No fixed navbar on account pages: a short top offset instead of .cinema-page's navbar clearance. */}
					<div className="relative min-h-screen overflow-x-clip pt-[calc(2rem+var(--announcement-height))] pb-28 lg:pt-[calc(3rem+var(--announcement-height))] lg:pb-16">
						{/* The same full-width workspace gutters as the admin panel: each page lays out its own grids, and text blocks cap their own measure. */}
						<main className="relative w-full">
							<div className="cinema-workspace">{children}</div>
						</main>
					</div>
				</div>
			</div>
		</RequireAuth>
	);
}
