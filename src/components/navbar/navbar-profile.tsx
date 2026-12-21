import { Link } from "@tanstack/react-router";
import { LogOut, User, Users } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { m } from "@/paraglide/messages";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";

import { NavbarProfilePolicyHint } from "./navbar-profile-policy-hint";
import { useProfileMenu } from "./use-profile-menu";

export function NavbarProfile() {
	const { profileName, avatarUrl, policy, links, logout, isLoggingOut } = useProfileMenu();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={<Button variant="ghost" size="icon-lg" aria-label={profileName} />}>
				<Avatar className="group-hover/button:ring-primary/50 size-7">
					<AvatarImage src={avatarUrl} alt={profileName} />
					<AvatarFallback>
						<User className="size-5" />
					</AvatarFallback>
				</Avatar>
			</DropdownMenuTrigger>

			<DropdownMenuContent align="end" sideOffset={12} size="lg">
				<DropdownMenuGroup>
					<DropdownMenuLabel size="lg">
						<div className="flex items-center gap-4">
							<Avatar className="size-12">
								<AvatarImage src={avatarUrl} />
								<AvatarFallback>
									<User className="size-6" />
								</AvatarFallback>
							</Avatar>
							<div>
								<p className="text-foreground flex items-center gap-2 font-bold">{profileName}</p>
								<p className="text-muted-foreground text-sm">{m.common_active_profile()}</p>
								<NavbarProfilePolicyHint policy={policy} />
							</div>
						</div>
					</DropdownMenuLabel>
				</DropdownMenuGroup>

				<DropdownMenuSeparator />

				<DropdownMenuGroup>
					{/* Plugin profile-menu slot — contributions from ui.json (no per-plugin code). */}
					<PluginSlotHost name="navbar-profile-menu" menuItemSize="lg" />

					{links.map(({ to, label, Icon }) => (
						<DropdownMenuItem key={to} size="lg" render={<Link to={to} preloadDelay={250} />}>
							<Icon className="text-muted-foreground size-4" />
							{label}
						</DropdownMenuItem>
					))}
				</DropdownMenuGroup>

				<DropdownMenuSeparator />

				<DropdownMenuGroup>
					<DropdownMenuItem size="lg" render={<Link to="/auth/profiles" preloadDelay={250} />}>
						<Users className="text-muted-foreground size-4" />
						{m.components_navbar_change_profile()}
					</DropdownMenuItem>

					<DropdownMenuItem size="lg" disabled={isLoggingOut} onClick={logout} variant="destructive">
						<LogOut className="size-4" />
						{isLoggingOut ? m.components_navbar_logging_out() : m.components_navbar_log_out()}
					</DropdownMenuItem>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
