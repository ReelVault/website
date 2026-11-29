import packageInfo from "../../package.json";

const STORAGE_KEY = "reelvault:web:whats-new:seen";

/** The client build version comes from package.json; the server reports its own in bootstrap. */
export const APP_VERSION: string = packageInfo.version;

export interface WhatsNewLink {
	id: "view" | "notifications" | "player" | "downloads";
	to: string;
	hash?: string;
}

export const WHATS_NEW_LINKS: readonly WhatsNewLink[] = [
	{ id: "view", to: "/settings", hash: "settings-view" },
	{ id: "notifications", to: "/settings", hash: "settings-notifications" },
	{ id: "player", to: "/settings", hash: "settings-player" },
	{ id: "downloads", to: "/downloads" },
];

/** A web or server upgrade is a new release; both versions gate the dialog. */
export function whatsNewReleaseKey(appVersion: string, serverVersion: string | null | undefined): string {
	return `${appVersion}:${serverVersion ?? "unknown"}`;
}

export function readSeenWhatsNewRelease(): string | null {
	try {
		return localStorage.getItem(STORAGE_KEY);
	} catch {
		return null;
	}
}

export function markWhatsNewReleaseSeen(key: string): void {
	try {
		localStorage.setItem(STORAGE_KEY, key);
	} catch {
		// Private browsing can block storage; dismissal still holds for this session.
	}
}

/** A first visit is not an update: record the release without interrupting onboarding. */
export function shouldShowWhatsNew(key: string, seen: string | null): boolean {
	return seen !== null && seen !== key;
}
