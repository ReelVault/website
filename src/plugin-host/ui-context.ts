import {
	PLUGIN_UI_PROTOCOL_VERSION,
	type PluginUiContext,
	type PluginUiDeviceContext,
	type PluginUiPlayerContext,
} from "@reelvault/sdk/plugin";

import { getReelVaultApiUrl } from "@/client/client";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useTheme } from "@/components/theme-provider";
import { getAppLocale } from "@/utils/locale";
import { readBrowserName, readOsName } from "@/utils/user-agent-utils";

import { usePlayerBridgeState } from "./player-bridge-state";

function readDeviceContext(): PluginUiDeviceContext {
	if (typeof navigator === "undefined") return {};

	const userAgent = navigator.userAgent;
	const browser = readBrowserName(userAgent);
	const os = readOsName(userAgent);

	return {
		userAgent,
		language: navigator.language,
		...(typeof window !== "undefined" ? { screenResolution: `${window.screen.width}x${window.screen.height}` } : {}),
		...(browser ? { browser } : {}),
		...(os ? { os } : {}),
	};
}

export interface PluginSurfaceIdentity {
	pluginId: string;
	/** Page id when the surface is a page or tab. */
	page?: string | undefined;
	/** Dialog id when the surface is a dialog. */
	dialog?: string | undefined;
	params?: Record<string, string> | undefined;
	player?: PluginUiPlayerContext | undefined;
}

/** Builds the ambient context shared with a mounted plugin surface. */
export function usePluginUiContext(identity: PluginSurfaceIdentity): PluginUiContext {
	const { user, profile } = useCurrentUser();
	const { resolvedTheme } = useTheme();
	const locale = getAppLocale();
	const device = readDeviceContext();
	const livePlayer = usePlayerBridgeState();
	// A surface opened from a player slot keeps its mount-time values; the live
	// bridge fills in the rest (session, paused, rate, volume, buffered). When
	// no player is mounted, only the slot's own values are shared.
	const hasLivePlayer = livePlayer.mediaFileId !== undefined || livePlayer.currentTime !== undefined;
	const player = hasLivePlayer ? { ...identity.player, ...livePlayer } : identity.player;

	return {
		protocolVersion: PLUGIN_UI_PROTOCOL_VERSION,
		pluginId: identity.pluginId,
		...(identity.page ? { page: identity.page } : {}),
		...(identity.dialog ? { dialog: identity.dialog } : {}),
		params: identity.params ?? {},
		locale,
		theme: resolvedTheme === "light" ? "light" : "dark",
		apiBaseUrl: getReelVaultApiUrl(),
		...(typeof window !== "undefined" ? { pageUrl: window.location.href } : {}),
		...(user ? { user: { id: user.id, role: user.role, name: user.name } } : {}),
		...(profile ? { profile: { id: profile.id, name: profile.name } } : {}),
		...(player ? { player } : {}),
		device,
	};
}
