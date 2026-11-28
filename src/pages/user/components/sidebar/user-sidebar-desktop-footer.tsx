import { Link } from "@tanstack/react-router";
import { House, LogOut, RotateCcw } from "lucide-react";
import { ConfirmAction } from "@/components/confirm-action";
import { m } from "@/paraglide/messages";

interface UserSidebarDesktopFooterProps {
	onLogout: () => Promise<void>;
}

export function UserSidebarDesktopFooter({ onLogout }: UserSidebarDesktopFooterProps) {
	return (
		<div className="border-border/60 hidden flex-col gap-1 border-t pt-4 lg:flex">
			<Link
				to="/auth/profiles"
				className="text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:ring-ring flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors outline-none focus-visible:ring-3"
			>
				<RotateCcw className="size-4.5" aria-hidden="true" />
				{m.user_switch_profile()}
			</Link>
			<Link
				to="/"
				className="text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:ring-ring flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors outline-none focus-visible:ring-3"
			>
				<House className="size-4.5" aria-hidden="true" />
				{m.user_back_to_service()}
			</Link>
			<ConfirmAction
				title={m.user_logout_profile()}
				description={m.user_current_session_terminated()}
				confirmLabel={m.components_navbar_log_out()}
				onConfirm={onLogout}
				className="text-muted-foreground hover:bg-destructive/30 hover:text-destructive focus-visible:ring-ring flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors outline-none focus-visible:ring-3"
			>
				<LogOut className="size-4.5" aria-hidden="true" />
				{m.components_navbar_log_out()}
			</ConfirmAction>
		</div>
	);
}
