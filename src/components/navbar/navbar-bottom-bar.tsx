import { Link } from "@tanstack/react-router";
import { Ellipsis } from "lucide-react";
import { m } from "@/paraglide/messages";
import { NAVBAR_ACTIVE_CLASS } from "./navbar-links";
import { setNavbarMobileMenuOpen } from "./navbar-mobile-menu-store";
import type { NavbarEntry } from "./use-navbar-entries";

export function NavbarBottomBar({ links }: { links: NavbarEntry[] }) {
	return (
		<div className="border-border bg-background/95 supports-[backdrop-filter]:bg-background/80 fixed inset-x-0 bottom-0 z-(--z-nav) border-t backdrop-blur-xl backdrop-saturate-150 md:hidden">
			<div className="mx-auto flex max-w-md items-stretch gap-1 px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))]">
				{links.map(({ label, href, Icon }) => (
					<Link
						key={href}
						to={href}
						preloadDelay={250}
						className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs transition-colors"
						activeProps={{ className: NAVBAR_ACTIVE_CLASS, "aria-current": "page" }}
						inactiveProps={{ className: "text-foreground/80 hover:bg-muted/40 hover:text-foreground" }}
						activeOptions={{ includeSearch: false }}
					>
						<Icon className="size-5" aria-hidden="true" />
						<span className="max-w-full truncate">{label}</span>
					</Link>
				))}
				<button
					type="button"
					className="text-foreground/80 hover:bg-muted/40 hover:text-foreground flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs transition-colors"
					onClick={() => setNavbarMobileMenuOpen(true)}
				>
					<Ellipsis className="size-5" aria-hidden="true" />
					<span className="max-w-full truncate">{m.components_app_navbar_more()}</span>
				</button>
			</div>
		</div>
	);
}
