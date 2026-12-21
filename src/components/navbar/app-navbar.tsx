import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Menu } from "lucide-react";
import { lazy, Suspense } from "react";

import { DecorAnchor } from "@/components/decor/decor-anchor";
import { RealtimeStatusIndicator } from "@/components/realtime-status-indicator";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import { m } from "@/paraglide/messages";

import { Logo } from "../logo";
import { NavbarDownloadsIndicator } from "./navbar-downloads-indicator";
import { NAVBAR_ACTIVE_CLASS, PRIMARY_MOBILE_LINK_COUNT } from "./navbar-links";
import { setNavbarMobileMenuOpen, useNavbarMobileMenu } from "./navbar-mobile-menu-store";
import { NavbarSearchGroup } from "./navbar-search-group";
import { type NavbarEntry, useNavbarEntries } from "./use-navbar-entries";

// Breakpoint-only and interaction-only surfaces live in their own chunks: a
// phone never downloads the desktop menus, and the mobile sheet loads on open.
const NavbarBottomBar = lazy(async () => {
	const mod = await import("./navbar-bottom-bar");

	return { default: mod.NavbarBottomBar };
});
const NavbarLibraryMenu = lazy(async () => {
	const mod = await import("./navbar-library-menu");

	return { default: mod.NavbarLibraryMenu };
});
const NavbarLocaleSwitcher = lazy(async () => {
	const mod = await import("./navbar-locale-switcher");

	return { default: mod.NavbarLocaleSwitcher };
});
const NavbarMobileSheet = lazy(async () => {
	const mod = await import("./navbar-mobile-sheet");

	return { default: mod.NavbarMobileSheet };
});
const NavbarNotifications = lazy(async () => {
	const mod = await import("./navbar-notifications");

	return { default: mod.NavbarNotifications };
});
const NavbarProfile = lazy(async () => {
	const mod = await import("./navbar-profile");

	return { default: mod.NavbarProfile };
});

function MobileSheetMenu({ entries }: { entries: NavbarEntry[] }) {
	const open = useNavbarMobileMenu();

	return (
		<>
			<Button
				variant="ghost"
				size="icon-lg"
				aria-label={m.components_navbar_open_mobile_menu()}
				className="xl:hidden"
				onClick={() => setNavbarMobileMenuOpen(true)}
			>
				<Menu data-icon="inline-start" aria-hidden="true" />
			</Button>
			{open && (
				<Suspense fallback={null}>
					<NavbarMobileSheet entries={entries} />
				</Suspense>
			)}
		</>
	);
}

export function AppNavbar() {
	// Entries are pathname-free data computed once here; each surface's Links
	// own their active state, so location publishes re-render no navbar body.
	const { core, plugins } = useNavbarEntries();
	const allEntries = [...core, ...plugins];
	// CSS-hidden representations stay unmounted outside their breakpoint band.
	const isMdUp = useMediaQuery("(min-width: 768px)");
	const isXl = useMediaQuery("(min-width: 1280px)");

	return (
		<>
			<nav
				className={cn(
					"border-border bg-background/95 supports-backdrop-filter:bg-background/80 fixed inset-x-0 top-[var(--announcement-height)] z-(--z-nav) border-b shadow-[0_1px_12px_oklch(0_0_0/0.25)] backdrop-blur-xl backdrop-saturate-150 xl:py-2",
				)}
			>
				<div className="cinema-canvas flex h-14 items-center xl:h-11">
					<Link
						to="/dashboard"
						preloadDelay={250}
						className="group relative flex min-h-11 items-center gap-2.5"
						aria-label={m.web_navbar_home_aria()}
					>
						<Logo className="h-7 w-auto transition-transform group-hover:scale-[1.02]" />
						<DecorAnchor name="logo" />
					</Link>

					{isMdUp && !isXl && (
						<div className="ml-8 hidden w-full items-center justify-center gap-1 md:flex xl:hidden">
							{core.slice(0, PRIMARY_MOBILE_LINK_COUNT).map(({ href, label, Icon }) => (
								<Link
									key={href}
									to={href}
									preloadDelay={250}
									className="flex min-h-12 max-w-24 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs transition-colors"
									activeProps={{ className: NAVBAR_ACTIVE_CLASS }}
									inactiveProps={{ className: "text-foreground/80 hover:bg-muted/40 hover:text-foreground" }}
									activeOptions={{ includeSearch: false }}
								>
									<Icon className="size-5" aria-hidden="true" />
									<span>{label}</span>
								</Link>
							))}
						</div>
					)}

					{isXl && (
						<Suspense fallback={null}>
							<NavbarLibraryMenu entries={allEntries} />
						</Suspense>
					)}

					<div className="ml-auto flex items-center gap-2">
						<RealtimeStatusIndicator />

						<NavbarSearchGroup />

						<NavbarDownloadsIndicator />

						<Suspense fallback={null}>
							<NavbarNotifications />
						</Suspense>

						{isXl && (
							<Suspense fallback={null}>
								<NavbarLocaleSwitcher />
							</Suspense>
						)}

						{isXl && (
							<div className="hidden xl:block">
								<Suspense fallback={null}>
									<NavbarProfile />
								</Suspense>
							</div>
						)}

						{!isXl && <MobileSheetMenu entries={allEntries} />}
					</div>
				</div>
				<DecorAnchor name="navbar" />
			</nav>
			{/* Bottom navigation bar (below md). Outside <nav>: its backdrop-filter would make the bar
		    position against the navbar instead of the viewport. */}
			{!isMdUp && (
				<Suspense fallback={null}>
					<NavbarBottomBar links={core.slice(0, PRIMARY_MOBILE_LINK_COUNT)} />
				</Suspense>
			)}
		</>
	);
}
