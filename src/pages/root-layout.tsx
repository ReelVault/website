import { useLocation } from "@tanstack/react-router";
import { lazy, type ReactNode, Suspense, useEffect } from "react";

import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useUiScale } from "@/client/hooks/use-interface-scale";
import { usePluginManifestRealtimeSync, usePluginSlots } from "@/client/hooks/use-plugin-ui";
import { useProfileAccent } from "@/client/hooks/use-profile-accent";
import { useProfilePreferences } from "@/client/hooks/use-profile-preferences";
import { AnnouncementBanner } from "@/components/announcement-banner";
import { CommandPaletteLauncher } from "@/components/command-palette/command-palette-launcher";
import { DecorationsProvider } from "@/components/decor/decorations";
import { NavigationFocus } from "@/components/navigation-focus";
import { OfflineBanner } from "@/components/offline-banner";
import { ApiContractProvider } from "@/components/providers/api-contract-provider";
import { RandomPickLauncher } from "@/components/random-pick/random-pick-launcher";
import { ThemeProvider, useTheme } from "@/components/theme-provider";
import { m } from "@/paraglide/messages";
import { PluginDialogProvider } from "@/plugin-host/plugin-dialogs";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";
import { applyUiScale } from "@/utils/interface-scale";
import { getAppDirection, getAppLocale } from "@/utils/locale";
import { applyProfileAccent } from "@/utils/profile-accent";
import { isPublicNoSessionPath } from "@/utils/public-paths";
import { isTvDevice } from "@/utils/tv-device";
import "@/styles/globals.css";

// sonner statically imports a @base-ui helper — keeping it lazy is what keeps
// the whole ui-core chunk out of the eager startup graph.
const Toaster = lazy(async () => ({ default: (await import("sonner")).Toaster }));

// Realtime subscriptions only enhance live views; the chunk loads after the
// shell mounts instead of sitting in the eager startup graph.
const RealtimeSubscriptions = lazy(async () => {
	const mod = await import("@/components/providers/realtime-provider");

	return { default: mod.RealtimeProvider };
});

function TvModeFlag() {
	useEffect(() => {
		if (isTvDevice()) {
			document.documentElement.dataset.tv = "";
		}
	}, []);

	return null;
}

function DocumentLocaleFlag() {
	useEffect(() => {
		const locale = getAppLocale();
		document.documentElement.lang = locale;
		document.documentElement.dir = getAppDirection(locale);
	}, []);

	return null;
}

/** Applies the profile's UI scale and accent color; one user subscription for both. */
function ProfileDisplayFlags() {
	// Boolean selector: re-renders only when crossing a public/no-session boundary.
	const isPublicPath = useLocation({ select: (location) => isPublicNoSessionPath(location.pathname) });
	const { profile } = useCurrentUser({ enabled: !isPublicPath });
	const profileId = profile?.id;
	const scale = useUiScale(profileId);
	const accent = useProfileAccent(profileId);

	useEffect(() => {
		applyUiScale(scale);
	}, [scale]);

	useEffect(() => {
		applyProfileAccent(accent);
	}, [accent]);

	return null;
}

/**
 * The one theme owner: the active profile's server preference, pushed into
 * the theme store at boot and whenever the preferences change (a save in this
 * or another session). The provider's localStorage mirror only seeds the
 * first paint before this lands; nothing else calls `setTheme`.
 */
function ServerThemePreference() {
	const { setTheme } = useTheme();
	// A signed-out visit has no profile preference to apply; the boot mirror
	// (or the dark default) stands until a profile signs in.
	const isPublicPath = useLocation({ select: (location) => isPublicNoSessionPath(location.pathname) });
	const { profile } = useCurrentUser({ enabled: !isPublicPath });
	const serverTheme = useProfilePreferences(profile?.id).preferences?.theme;

	useEffect(() => {
		if (serverTheme) setTheme(serverTheme);
	}, [serverTheme, setTheme]);

	return null;
}

export function RootLayout({ children }: { children: ReactNode }) {
	usePluginManifestRealtimeSync();
	// The lazy slot host pulls the plugin surface, tabs and menu primitives with it. Without a
	// contribution there is nothing to render, so do not load that graph at all.
	const { contributions: overlayContributions } = usePluginSlots("root-floating-overlay");

	// QueryClientProvider lives in main.tsx around the router, so this tree is
	// already inside a single query client.
	return (
		<ApiContractProvider>
			<TvModeFlag />
			<DocumentLocaleFlag />
			<ProfileDisplayFlags />
			<NavigationFocus />
			<ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
				<ServerThemePreference />
				<PluginDialogProvider>
					<DecorationsProvider>
						<AnnouncementBanner />
						{children}
						<OfflineBanner />
						{overlayContributions.length > 0 && <PluginSlotHost name="root-floating-overlay" excludePaths={["/player"]} />}
						<CommandPaletteLauncher />
						<RandomPickLauncher />
						{/* sonner's theme="system" follows the OS colour scheme through matchMedia. */}
						<Suspense fallback={null}>
							<Toaster
								theme="system"
								richColors
								closeButton
								toastOptions={{ closeButtonAriaLabel: m.common_close() }}
								position="bottom-right"
								mobileOffset={{ bottom: "calc(4rem + env(safe-area-inset-bottom))" }}
							/>
						</Suspense>
						<Suspense fallback={null}>
							<RealtimeSubscriptions />
						</Suspense>
					</DecorationsProvider>
				</PluginDialogProvider>
			</ThemeProvider>
		</ApiContractProvider>
	);
}
