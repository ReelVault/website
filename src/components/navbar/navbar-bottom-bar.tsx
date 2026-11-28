import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Ellipsis } from "lucide-react";
import { useHiddenPages } from "@/client/hooks/use-profiles";
import { m } from "@/paraglide/messages";
import { filterHiddenPages } from "@/utils/hidden-pages";
import { NAVBAR_ACTIVE_CLASS, NAVBAR_LINKS, PRIMARY_MOBILE_LINK_COUNT } from "./navbar-links";
import { setNavbarMobileMenuOpen } from "./navbar-mobile-menu-store";

interface NavbarBottomBarProps {
	pathname: string;
}

export function NavbarBottomBar({ pathname }: NavbarBottomBarProps) {
	const isLinkActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

	const hiddenPages = useHiddenPages();
	const primaryLinks = filterHiddenPages(NAVBAR_LINKS, hiddenPages).slice(0, PRIMARY_MOBILE_LINK_COUNT);

	return (
		<div className="border-border bg-background/95 supports-[backdrop-filter]:bg-background/80 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-xl backdrop-saturate-150 md:hidden">
			<div className="mx-auto flex max-w-md items-stretch gap-1 px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))]">
				{primaryLinks.map(({ label, href, icon: Icon }) => {
					const isActive = isLinkActive(href);

					return (
						<Link
							key={href}
							to={href}
							aria-current={isActive ? "page" : undefined}
							className={cn("flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs transition-colors", {
								[NAVBAR_ACTIVE_CLASS]: isActive,
								"text-foreground/80 hover:bg-muted/40 hover:text-foreground": !isActive,
							})}
						>
							<Icon className="size-5" aria-hidden="true" />
							<span>{label}</span>
						</Link>
					);
				})}
				<button
					type="button"
					className="text-foreground/80 hover:bg-muted/40 hover:text-foreground flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs transition-colors"
					onClick={() => setNavbarMobileMenuOpen(true)}
				>
					<Ellipsis className="size-5" aria-hidden="true" />
					<span>{m.components_app_navbar_more()}</span>
				</button>
			</div>
		</div>
	);
}
