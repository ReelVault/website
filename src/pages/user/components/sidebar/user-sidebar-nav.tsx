import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "cn";
import type { LucideIcon } from "lucide-react";

import { useUnreadNotificationCount } from "@/client/hooks/use-notifications";
import { useHiddenPages } from "@/client/hooks/use-profile-preferences";
import { useMeNavigation } from "@/client/hooks/use-viewer";
import { m } from "@/paraglide/messages";
import { filterHiddenPages } from "@/utils/hidden-pages";
import { isNavigationEntryVisible } from "@/utils/viewer-navigation";

import { isUserNavItemActive, USER_NAV_ITEMS } from "./user-sidebar-items";

/** Badge leaf: subscribes to the unread count itself so count changes re-render only the badge. */
function UnreadBadgeLeaf() {
	const { data } = useUnreadNotificationCount();
	const badge = data?.count ?? 0;
	if (badge === 0) return null;
	return (
		<span className="bg-primary text-primary-foreground absolute top-1 right-1 flex size-4 items-center justify-center rounded-full text-xs font-bold lg:static lg:ml-auto">
			{badge > 9 ? "9+" : badge}
		</span>
	);
}

/** Item leaf: owns the boolean active selector so location publishes re-render only flipping items. */
function UserSidebarNavItem({ label, href, icon: Icon }: { label: string; href: string; icon: LucideIcon }) {
	const active = useLocation({ select: (location) => isUserNavItemActive(location.pathname, href) });
	return (
		<Link
			to={href}
			preloadDelay={250}
			aria-current={active ? "page" : undefined}
			className={cn(
				"group text-muted-foreground hover:bg-muted/60 hover:text-foreground relative flex min-h-10 items-center justify-center gap-3 rounded-xl px-3 py-2.5 transition-colors max-lg:shrink-0 lg:justify-start",
				active && "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary",
			)}
		>
			<Icon className="size-4.5" aria-hidden="true" />
			<span className="hidden text-sm font-medium lg:block">{label}</span>
			{href === "/notifications" && <UnreadBadgeLeaf />}
		</Link>
	);
}

export function UserSidebarNav() {
	const { navigation } = useMeNavigation();
	const hiddenPages = useHiddenPages();
	const navItems = filterHiddenPages(USER_NAV_ITEMS, hiddenPages).filter((item) =>
		isNavigationEntryVisible(navigation, "user", item.routeId),
	);

	return (
		<nav
			className="flex min-w-0 flex-1 items-center justify-around gap-1 max-lg:overflow-x-auto lg:flex-col lg:items-stretch lg:justify-start"
			aria-label={m.user_panel_heading()}
		>
			<p className="text-muted-foreground mb-2 hidden px-3 text-xs font-semibold lg:block">{m.user_your_space()}</p>
			{navItems.map(({ label, href, icon }) => (
				<UserSidebarNavItem key={href} label={label} href={href} icon={icon} />
			))}
		</nav>
	);
}
