import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Baby, LogOut, Menu, User } from "lucide-react";
import { useOverlayHistory } from "@/hooks/use-overlay-history";
import { m } from "@/paraglide/messages";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Separator } from "../ui/separator";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "../ui/sheet";
import { NavbarSheetLibraries } from "./navbar-library-menu";
import { NAVBAR_ACTIVE_CLASS } from "./navbar-links";
import { setNavbarMobileMenuOpen, useNavbarMobileMenu } from "./navbar-mobile-menu-store";
import { NavbarProfilePolicyHint } from "./navbar-profile-policy-hint";
import { useNavbarEntries } from "./use-navbar-entries";
import { useProfileMenu } from "./use-profile-menu";

/** One row of the sheet: navigation entries, profile destinations and plugin actions share it. */
const SHEET_ROW_CLASS =
	"flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4.5 [&_svg]:shrink-0";

const SHEET_ROW_IDLE_CLASS = "text-muted-foreground hover:text-foreground";

function closeSheet() {
	setNavbarMobileMenuOpen(false);
}

/**
 * Mobile and tablet navigation. Everything below xl lives here, including the profile
 * menu, so account pages are one tap away instead of a dropdown nested in the sheet.
 */
export function NavbarMobileSheet() {
	const open = useNavbarMobileMenu();
	const { core, plugins } = useNavbarEntries();
	const { profileName, avatarUrl, isKids, policyProfile, links, logout, isLoggingOut } = useProfileMenu();
	useOverlayHistory(open, closeSheet);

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
							<p className="flex items-center gap-2 truncate font-bold">
								{profileName}
								{isKids && (
									<Badge variant="outline" size="sm">
										<Baby className="size-3" aria-hidden="true" /> {m.auth_kids_badge()}
									</Badge>
								)}
							</p>
							<SheetClose
								nativeButton={false}
								render={<Link to="/auth/profiles" className="text-primary text-sm font-medium hover:underline" />}
							>
								{m.components_navbar_change_profile()}
							</SheetClose>
							<NavbarProfilePolicyHint profile={policyProfile} />
						</div>
					</div>
				</SheetHeader>

				<nav aria-label={m.components_navbar_catalog_tagline()} className="flex flex-col gap-1 px-4">
					{[...core, ...plugins].map(({ href, label, Icon, isActive, libraryType }) => (
						<div key={href} className="flex flex-col gap-1">
							<SheetClose
								nativeButton={false}
								render={
									<Link
										to={href}
										aria-current={isActive ? "page" : undefined}
										className={cn(SHEET_ROW_CLASS, isActive ? NAVBAR_ACTIVE_CLASS : SHEET_ROW_IDLE_CLASS)}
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

				<div className="flex flex-col gap-1 px-4 pb-6">
					<PluginSlotHost name="navbar-profile-menu" variant="list-items" buttonClassName={cn(SHEET_ROW_CLASS, SHEET_ROW_IDLE_CLASS)} />
					{links.map(({ to, label, Icon }) => (
						<SheetClose key={to} nativeButton={false} render={<Link to={to} className={cn(SHEET_ROW_CLASS, SHEET_ROW_IDLE_CLASS)} />}>
							<Icon aria-hidden="true" />
							{label}
						</SheetClose>
					))}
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
