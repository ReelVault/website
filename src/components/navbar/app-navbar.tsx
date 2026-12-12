import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "cn";
import { RealtimeStatusIndicator } from "@/components/realtime-status-indicator";
import { m } from "@/paraglide/messages";
import { Logo } from "../logo";
import { NavbarBottomBar } from "./navbar-bottom-bar";
import { NavbarDownloadsIndicator } from "./navbar-downloads-indicator";
import { NavbarLibraryMenu } from "./navbar-library-menu";
import { NAVBAR_ACTIVE_CLASS, PRIMARY_MOBILE_LINK_COUNT } from "./navbar-links";
import { NavbarLocaleSwitcher } from "./navbar-locale-switcher";
import { NavbarMobileSheet } from "./navbar-mobile-sheet";
import { NavbarNotifications } from "./navbar-notifications";
import { NavbarProfile } from "./navbar-profile";
import { NavbarSearchGroup } from "./navbar-search-group";
import { useNavbarEntries } from "./use-navbar-entries";

export function AppNavbar() {
	const { pathname } = useLocation();
	const { core, plugins } = useNavbarEntries();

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
						className="group flex min-h-11 items-center gap-2.5"
						aria-label={m.web_navbar_home_aria()}
					>
						<Logo className="h-7 w-auto transition-transform group-hover:scale-[1.02]" />
					</Link>

					<div className="ml-8 hidden w-full items-center justify-center gap-1 md:flex xl:hidden">
						{core.slice(0, PRIMARY_MOBILE_LINK_COUNT).map(({ href, label, Icon, isActive }) => (
							<Link
								key={href}
								to={href}
								preloadDelay={250}
								aria-current={isActive ? "page" : undefined}
								className={cn(
									"flex min-h-12 max-w-24 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs transition-colors",
									{
										[NAVBAR_ACTIVE_CLASS]: isActive,
										"text-foreground/80 hover:bg-muted/40 hover:text-foreground": !isActive,
									},
								)}
							>
								<Icon className="size-5" aria-hidden="true" />
								<span>{label}</span>
							</Link>
						))}
					</div>

					<NavbarLibraryMenu entries={[...core, ...plugins]} />

					<div className="ml-auto flex items-center gap-2">
						<RealtimeStatusIndicator />

						<NavbarSearchGroup />

						<NavbarDownloadsIndicator />

						<NavbarNotifications />

						<NavbarLocaleSwitcher />

						<div className="hidden xl:block">
							<NavbarProfile />
						</div>

						<NavbarMobileSheet />
					</div>
				</div>
			</nav>
			{/* Bottom navigation bar (below md). Outside <nav>: its backdrop-filter would make the bar
		    position against the navbar instead of the viewport. */}
			<NavbarBottomBar pathname={pathname} />
		</>
	);
}
