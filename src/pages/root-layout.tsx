import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { useUiScale } from "@/client/hooks/use-interface-scale";
import { usePluginManifestRealtimeSync, usePluginSlots } from "@/client/hooks/use-plugin-ui";
import { useProfileAccent } from "@/client/hooks/use-profile-accent";
import { useViewer } from "@/client/hooks/use-viewer";
import { AnnouncementBanner } from "@/components/announcement-banner";
import { CommandPaletteLauncher } from "@/components/command-palette/command-palette-launcher";
import { OfflineBanner } from "@/components/offline-banner";
import { ApiContractProvider } from "@/components/providers/api-contract-provider";
import { RealtimeProvider } from "@/components/providers/realtime-provider";
import { RandomPickLauncher } from "@/components/random-pick/random-pick-launcher";
import { ThemeProvider } from "@/components/theme-provider";
import { WhatsNewDialog } from "@/components/whats-new-dialog";
import { m } from "@/paraglide/messages";
import { PluginDialogProvider } from "@/plugin-host/plugin-dialogs";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";
import { applyUiScale } from "@/utils/interface-scale";
import { getAppLocale } from "@/utils/locale";
import { applyProfileAccent } from "@/utils/profile-accent";
import { isTvDevice } from "@/utils/tv-device";
import "@/styles/globals.css";

// sonner statically imports a @base-ui helper — keeping it lazy is what keeps
// the whole ui-core chunk out of the eager startup graph.
const Toaster = lazy(async () => ({ default: (await import("sonner")).Toaster }));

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
		document.documentElement.lang = getAppLocale();
	}, []);

	return null;
}

function InterfaceScaleFlag() {
	const profileId = useViewer().session?.profile?.id;
	const scale = useUiScale(profileId);

	useEffect(() => {
		applyUiScale(scale);
	}, [scale]);

	return null;
}

function AccentColorFlag() {
	const profileId = useViewer().session?.profile?.id;
	const accent = useProfileAccent(profileId);

	useEffect(() => {
		applyProfileAccent(accent);
	}, [accent]);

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
		<RealtimeProvider>
			<ApiContractProvider>
				<TvModeFlag />
				<DocumentLocaleFlag />
				<InterfaceScaleFlag />
				<AccentColorFlag />
				<ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
					<PluginDialogProvider>
						<AnnouncementBanner />
						<WhatsNewDialog />
						{children}
						<OfflineBanner />
						{overlayContributions.length > 0 && <PluginSlotHost name="root-floating-overlay" excludePaths={["/player"]} />}
						<CommandPaletteLauncher />
						<RandomPickLauncher />
						{/* Inside ThemeProvider: sonner's theme="system" reads next-themes from context. */}
						<Suspense fallback={null}>
							<Toaster
								theme="system"
								richColors
								closeButton
								toastOptions={{ closeButtonAriaLabel: m.common_close() }}
								position="bottom-right"
							/>
						</Suspense>
					</PluginDialogProvider>
				</ThemeProvider>
			</ApiContractProvider>
		</RealtimeProvider>
	);
}
