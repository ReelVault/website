import type { Page, Route } from "@playwright/test";
import type {
	Announcement,
	AuthProfile,
	AuthUser,
	LoginResponse,
	MeNavigation,
	MePermissions,
	Profile,
	ProfilePreferences,
	ServerCapabilities,
	ServerInfo,
	SessionResponse,
	SetupState,
} from "@reelvault/sdk";
import { API_CONTRACT_VERSION } from "@reelvault/sdk/common/contract/version";

/**
 * One mocked `/v1` API for every spec. The defaults are the real bootstrap the
 * app reads (server, setup, announcement, /me, permissions, navigation); a spec
 * overrides single routes. Everything is typed with the SDK's response types,
 * so a mock cannot drift from the contract without a type error.
 */

export interface MockReply {
	body?: unknown;
	contentType?: string;
	headers?: Record<string, string>;
	status?: number;
}

export interface MockRequest {
	method: string;
	pathname: string;
	route: Route;
}

export type MockHandler = (request: MockRequest) => MockReply | undefined | Promise<MockReply | undefined>;
export type MockRoute = MockHandler | MockReply;

export interface MockApiOptions {
	announcement?: Announcement | null;
	navigation?: MeNavigation;
	permissions?: MePermissions;
	/** Per-pathname overrides; a handler can mutate fixture state between requests. */
	routes?: Record<string, MockRoute>;
	server?: ServerInfo;
	setup?: SetupState;
}

/** Every request the page made, and the ones no mock answered (empty when the spec covers its flow). */
export interface MockApiLog {
	requests: string[];
	unhandled: string[];
}

export const TEST_USER: AuthUser = {
	id: "user-1",
	name: "Test User",
	email: "test@example.com",
	emailVerified: true,
	image: null,
	role: "user",
	twoFactorEnabled: false,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

export function testAuthProfile(overrides: Partial<AuthProfile> = {}): AuthProfile {
	return {
		id: "profile-1",
		userId: TEST_USER.id,
		name: "Test Profile",
		avatarUrl: null,
		policyId: null,
		policy: { id: null, name: null, rules: {} },
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		...overrides,
	};
}

export function testProfile(overrides: Partial<Profile> = {}): Profile {
	return {
		id: "profile-1",
		userId: TEST_USER.id,
		name: "Test Profile",
		avatarUrl: null,
		hasPin: false,
		policyId: null,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		...overrides,
	};
}

export const SIGNED_OUT_SESSION: SessionResponse = { session: null, user: null, profile: null };

export function signedInSession(profile: AuthProfile | null = testAuthProfile(), user: AuthUser = TEST_USER): SessionResponse {
	return { session: null, user, profile };
}

export const TEST_SERVER: ServerInfo = {
	version: "1.7.0",
	// The current contract comes from the SDK constant, so the fixture cannot drift when the contract moves.
	apiContractVersion: API_CONTRACT_VERSION,
	minWebVersion: "1.6.0",
	status: "ok",
};

export const TEST_SETUP: SetupState = { required: false, tokenRequired: false, next: "app" };

export const EMPTY_NAVIGATION: MeNavigation = { admin: [], user: [], hidden: [], pluginPages: [] };

export const DISABLED_CAPABILITIES: ServerCapabilities = { trickplay: false, downloads: false, cast: false, discovery: false };

export function testPermissions(overrides: Partial<MePermissions> = {}): MePermissions {
	return { permissions: [], capabilities: DISABLED_CAPABILITIES, profileSelectionRequired: false, ...overrides };
}

export const TEST_LOGIN: LoginResponse = { token: "test-token", user: TEST_USER, redirect: false };

/** The active profile's saved playback preferences, as the player reads them. */
export const TEST_PREFERENCES: ProfilePreferences = {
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

/** The page envelope every list endpoint answers with when the fixture has no rows. */
export const EMPTY_PAGE = { data: [], page: 1, limit: 50, total: 0, totalPages: 0, hasMore: false };

const HEALTH = {
	apiContractVersion: TEST_SERVER.apiContractVersion,
	environment: "development",
	status: "ok",
	subsystems: [],
	timestamp: "2026-01-01T00:00:00.000Z",
	uptime: 0,
};

async function fulfill(route: Route, reply: MockReply, cors: Record<string, string>): Promise<void> {
	// HLS manifests are raw text and segments raw bytes; everything else is a JSON resource.
	let body: string | Buffer | undefined;
	if (typeof reply.body === "string" || Buffer.isBuffer(reply.body)) {
		body = reply.body;
	} else if (reply.body !== undefined) {
		body = JSON.stringify(reply.body);
	}

	await route.fulfill({
		body,
		contentType: reply.contentType ?? "application/json",
		headers: { ...cors, ...reply.headers },
		status: reply.status ?? 200,
	});
}

export async function mockApi(page: Page, options: MockApiOptions = {}): Promise<MockApiLog> {
	const log: MockApiLog = { requests: [], unhandled: [] };
	const routes = options.routes ?? {};

	await page.route("**/v1/**", async (route) => {
		const request = route.request();
		const origin = request.headers().origin ?? "http://localhost:3000";
		const cors = { "access-control-allow-credentials": "true", "access-control-allow-origin": origin };

		if (request.method() === "OPTIONS") {
			await route.fulfill({
				headers: {
					...cors,
					"access-control-allow-headers": "content-type",
					"access-control-allow-methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
				},
				status: 204,
			});

			return;
		}

		const { pathname } = new URL(request.url());
		log.requests.push(`${request.method()} ${pathname}`);

		const custom = routes[pathname];
		if (custom !== undefined) {
			const reply = typeof custom === "function" ? await custom({ method: request.method(), pathname, route }) : custom;
			if (reply !== undefined) {
				await fulfill(route, reply, cors);

				return;
			}
		}

		const defaults: Record<string, MockReply> = {
			"/v1/announcement": options.announcement
				? { body: options.announcement }
				: { body: { code: "announcement.not_found", message: "No announcement is published" }, status: 404 },
			"/v1/health": { body: HEALTH },
			// Anonymous callers get the server's 401; a signed-in spec overrides it.
			"/v1/me": { body: { code: "unauthorized", message: "Unauthorized" }, status: 401 },
			"/v1/me/navigation": { body: options.navigation ?? EMPTY_NAVIGATION },
			"/v1/me/permissions": { body: options.permissions ?? testPermissions() },
			"/v1/plugins/ui/manifest": { body: { plugins: {} } },
			"/v1/server": { body: options.server ?? TEST_SERVER },
			"/v1/setup": { body: options.setup ?? TEST_SETUP },
		};
		const reply = defaults[pathname];
		if (reply) {
			await fulfill(route, reply, cors);

			return;
		}

		log.unhandled.push(`${request.method()} ${pathname}`);
		// An explicit 501 with the path stays visible in the UI/screenshot; an aborted
		// request could silently pass for a test that never needed the route.
		await route.fulfill({
			status: 501,
			contentType: "application/json",
			body: JSON.stringify({ code: "mock.unhandled", message: `No mock for ${request.method()} ${pathname}` }),
		});
	});

	return log;
}
