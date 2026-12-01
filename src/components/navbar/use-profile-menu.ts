import { useNavigate, useRouter } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { Monitor, MonitorSmartphone, Settings, Shield, ShieldCheck, Unplug, UserRound } from "lucide-react";
import { startTransition } from "react";
import { resolveApiAssetUrl } from "@/client/client";
import { useLogout } from "@/client/hooks/use-auth";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useViewer } from "@/client/hooks/use-viewer";
import { m } from "@/paraglide/messages";

export interface ProfileMenuLink {
	to: "/my" | "/remote" | "/quick-connect" | "/devices" | "/security" | "/settings" | "/admin";
	label: string;
	Icon: LucideIcon;
}

/**
 * Profile entries shared by the desktop dropdown and the mobile navigation sheet,
 * so both list the same destinations in the same order.
 */
export function useProfileMenu() {
	const navigate = useNavigate();
	const router = useRouter();
	const { profile } = useCurrentUser();
	const { viewer, hasPermission } = useViewer();
	const logoutMutation = useLogout();

	const links: ProfileMenuLink[] = [
		{ to: "/my", label: m.navbar_my_reelvault(), Icon: UserRound },
		{ to: "/remote", label: m.user_remote_pilot_heading(), Icon: MonitorSmartphone },
		{ to: "/quick-connect", label: m.components_navbar_quick_connect(), Icon: Unplug },
		{ to: "/devices", label: m.components_navbar_my_devices(), Icon: Monitor },
		{ to: "/security", label: m.user_security(), Icon: ShieldCheck },
		{ to: "/settings", label: m.navbar_settings(), Icon: Settings },
	];
	if (hasPermission("admin.access")) links.push({ to: "/admin", label: m.navbar_admin_panel(), Icon: Shield });

	const logout = (): void => {
		// Transition consumes the async logout + navigation without a floating chain.
		startTransition(async () => {
			// The logout hook reports a failure itself.
			const loggedOut = await logoutMutation.mutateAsync().then(
				() => true,
				() => false,
			);
			if (!loggedOut) return;

			await navigate({ to: "/auth/login", replace: true });
			await router.invalidate();
		});
	};

	return {
		profileName: profile?.name ?? m.components_navbar_select_profile(),
		avatarUrl: resolveApiAssetUrl(profile?.avatarUrl),
		isKids: profile?.kids === true,
		/** Bootstrap is the source of the policy hint; /me still owns the displayed profile identity. */
		policyProfile: viewer?.session?.profile ?? null,
		links,
		logout,
		isLoggingOut: logoutMutation.isPending,
	};
}
