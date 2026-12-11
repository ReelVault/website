import type { ProfilePreferences } from "@reelvault/sdk";
import type { Viewer } from "@/client/hooks/use-viewer";

export const PREFERENCES: ProfilePreferences = {
	language: "en",
	theme: "system",
	autoplay: true,
	autoSkipIntro: false,
	autoSkipCredits: false,
	autoSkipRecap: false,
	audioLanguage: null,
	audioLanguageMode: "pinned",
	subtitleLanguage: null,
	subtitleFallbackLanguages: null,
	subtitlesEnabled: true,
	forcedSubtitlesOnly: false,
	autoForcedSubtitles: false,
	preferHearingImpaired: false,
	continueWatchingMinutes: 10,
	resumeRewindSeconds: 5,
	watchlistAutoRemoveWatched: false,
	hideRatingOverlay: false,
	hdrMode: "auto",
	maxStreamingBitrateKbps: 0,
	mutedNotificationTypes: "",
	hiddenPages: "",
	subtitleSize: "normal",
	subtitlePosition: "bottom",
	subtitleColor: "white",
	subtitleBackground: "semi",
	profileId: "profile-1",
};

export const SESSION = {
	user: {
		id: "user-1",
		name: "Test User",
		email: "test@example.com",
		emailVerified: true,
		image: null,
		role: "user",
		twoFactorEnabled: false,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
	},
	profile: {
		id: "profile-1",
		userId: "user-1",
		name: "Test Profile",
		avatarUrl: null,
		policyId: null,
		policy: { id: null, name: null, rules: {} },
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
	},
	permissions: [],
	capabilities: {},
	profileSelectionRequired: false,
} satisfies NonNullable<Viewer["session"]>;

/** Public bootstrap payload used by guard, setup and navigation tests. */
export function bootstrapFixture(overrides: Partial<Viewer> = {}): Viewer {
	return {
		server: {
			version: "1.4.0",
			apiContractVersion: "1.4.0",
			minWebVersion: "1.4.0",
			status: "ok",
			capabilities: { trickplay: true, downloads: true },
		},
		setup: { required: false, tokenRequired: false, next: "app" },
		session: SESSION,
		navigation: { admin: [], user: [], hidden: [], pluginPages: [] },
		preferences: null,
		...overrides,
	};
}

export const USER_NAVIGATION: Viewer["navigation"] = {
	admin: [],
	user: ["home", "library", "search", "history", "collections", "player", "settings", "watchlist"],
	hidden: [
		"admin.dashboard",
		"admin.libraries",
		"admin.metadata",
		"admin.media",
		"admin.users",
		"admin.plugins",
		"admin.settings",
		"admin.audit",
		"admin.jobs",
		"admin.updates",
		"admin.backups",
	],
	pluginPages: [],
};

export const ADMIN_NAVIGATION: Viewer["navigation"] = {
	admin: [
		"admin.dashboard",
		"admin.libraries",
		"admin.metadata",
		"admin.media",
		"admin.users",
		"admin.plugins",
		"admin.settings",
		"admin.audit",
		"admin.jobs",
		"admin.updates",
		"admin.backups",
	],
	user: USER_NAVIGATION.user,
	hidden: [],
	pluginPages: [],
};
