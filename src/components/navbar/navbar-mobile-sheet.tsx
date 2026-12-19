import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { LogOut, Menu, User } from "lucide-react";
import { m } from "@/paraglide/messages";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Button } from "../ui/button";
import { Separator } from "../ui/separator";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "../ui/sheet";
import { NavbarSheetLibraries } from "./navbar-library-menu";
import { NAVBAR_ACTIVE_CLASS } from "./navbar-links";
import { NavbarMobileLocaleSwitcher } from "./navbar-locale-switcher";
import { setNavbarMobileMenuOpen, useNavbarMobileMenu } from "./navbar-mobile-menu-store";
import { NavbarProfilePolicyHint } from "./navbar-profile-policy-hint";
import type { NavbarEntry } from "./use-navbar-entries";
import { useProfileMenu } from "./use-profile-menu";

/** One row of the sheet: navigation entries, profile destinations and plugin actions share it. */
const SHEET_ROW_CLASS =
	"flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors hover:bg-muted/50 [&_svg]:size-4.5 [&_svg]:shrink-0";

const SHEET_ROW_IDLE_CLASS = "text-muted-foreground hover:text-foreground";

function closeSheet() {
	setNavbarMobileMenuOpen(false);
}

/**
 * Mobile and tablet navigation. Everything below xl lives here, including the profile
 * menu, so account pages are one tap away instead of a dropdown nested in the sheet.
 */
export function NavbarMobileSheet({ entries }: { entries: NavbarEntry[] }) {
	const open = useNavbarMobileMenu();
	const { profileName, avatarUrl, policy, links, logout, isLoggingOut } = useProfileMenu();

	return (
		<Sheet open={open} onOpenChange={setNavbarMobileMenuOpen}>
			<SheetTrigger
				render={
					<Button
						variant="ghost"
						size="icon-lg"
						aria-label={m.components_navbar_open_mobile_menu()}
						className="xl:hidden"
						onClick={() => setNavbarMobileMenuOpen(true)}
					/>
				}
			>
				<Menu data-icon="inline-start" aria-hidden="true" />
			</SheetTrigger>
			<SheetContent side="right" className="w-[min(22rem,calc(100vw-2rem))] overflow-y-auto">
				<SheetHeader>
					<SheetTitle className="sr-only">{m.common_brand_name()}</SheetTitle>
					<SheetDescription className="sr-only">{m.components_navbar_catalog_tagline()}</SheetDescription>
					<div className="flex items-center gap-3 pr-8">
						<Avatar className="size-11">
							<AvatarImage src={avatarUrl} alt="" />
							<AvatarFallback>
								<User className="size-5" />
							</AvatarFallback>
						</Avatar>
						<div className="flex min-w-0 flex-col">
							<p className="flex items-center gap-2 truncate font-bold">{profileName}</p>
							<SheetClose
								nativeButton={false}
								render={<Link to="/auth/profiles" preloadDelay={250} className="text-primary text-sm font-medium hover:underline" />}
							>
								{m.components_navbar_change_profile()}
							</SheetClose>
							<NavbarProfilePolicyHint policy={policy} />
						</div>
					</div>
				</SheetHeader>

				<nav aria-label={m.components_navbar_catalog_tagline()} className="flex flex-col gap-1 px-4">
					{entries.map(({ href, label, Icon, libraryType }) => (
						<div key={href} className="flex flex-col gap-1">
							<SheetClose
								nativeButton={false}
								render={
									<Link
										to={href}
										preloadDelay={250}
										className={SHEET_ROW_CLASS}
										activeProps={{ className: NAVBAR_ACTIVE_CLASS }}
										inactiveProps={{ className: SHEET_ROW_IDLE_CLASS }}
										activeOptions={{ includeSearch: false }}
									/>
								}
							>
								<Icon aria-hidden="true" />
								{label}
							</SheetClose>
							{libraryType && <NavbarSheetLibraries type={libraryType} onNavigate={closeSheet} />}
						</div>
					))}
				</nav>

				<Separator className="mx-4 my-2 w-auto" />

				<div className="flex flex-col gap-1 px-4 pb-2">
					<PluginSlotHost name="navbar-profile-menu" variant="list-items" buttonClassName={cn(SHEET_ROW_CLASS, SHEET_ROW_IDLE_CLASS)} />
					{links.map(({ to, label, Icon }) => (
						<SheetClose
							key={to}
							nativeButton={false}
							render={<Link to={to} preloadDelay={250} className={cn(SHEET_ROW_CLASS, SHEET_ROW_IDLE_CLASS)} />}
						>
							<Icon aria-hidden="true" />
							{label}
						</SheetClose>
					))}
				</div>

				<NavbarMobileLocaleSwitcher />

				<div className="flex flex-col gap-1 px-4 pt-2 pb-6">
					<button
						type="button"
						disabled={isLoggingOut}
						onClick={logout}
						className={cn(SHEET_ROW_CLASS, "text-destructive hover:bg-destructive/10 disabled:opacity-50")}
					>
						<LogOut aria-hidden="true" />
						{isLoggingOut ? m.components_navbar_logging_out() : m.components_navbar_log_out()}
					</button>
				</div>
			</SheetContent>
		</Sheet>
	);
}
