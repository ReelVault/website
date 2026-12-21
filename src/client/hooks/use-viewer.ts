import type {
	Announcement,
	AuthProfile,
	AuthUser,
	MeNavigation,
	MePermissions,
	Permission,
	ServerCapabilities,
	ServerInfo,
	SetupState,
} from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { type QueryClient, useQuery } from "@tanstack/react-query";

import { isPublicNoSessionPath } from "@/utils/public-paths";

import { reelvault } from "../client";
import { viewerKeys } from "../utils/query-keys";
import { currentProfileQueryOptions } from "./use-current-profile";

/** The signed-in principal as the shell uses it: who, which profile and what the server allows. */
export interface ViewerSession extends MePermissions {
	user: AuthUser;
	profile: AuthProfile | null;
}

/** What the shell needs before it renders, composed here from the server's separate resources. */
export interface Viewer {
	server: ServerInfo;
	setup: SetupState;
	session: ViewerSession | null;
	navigation: MeNavigation;
	announcement?: Announcement | null;
}

const ANONYMOUS_NAVIGATION: MeNavigation = { admin: [], user: [], hidden: [], pluginPages: [] };

/** Every capability stays off until the server grants it (signed out or still loading). */
export const DISABLED_CAPABILITIES: ServerCapabilities = {
	trickplay: false,
	downloads: false,
	cast: false,
	discovery: false,
};

/**
 * A 401/403/404 is a settled answer, not a transient failure. The SDK already
 * retries network errors once; one retry here keeps the total bounded.
 */
const viewerRetry = (failureCount: number, error: unknown): boolean => {
	if (error instanceof ReelVaultError && (error.status === 401 || error.status === 403 || error.status === 404)) return false;

	return failureCount < 1;
};

/**
 * Bare `/server` form only: capabilities are read from `/me/permissions`
 * (`session.capabilities`), never from here.
 */
export const serverQueryOptions = () => ({
	queryKey: viewerKeys.server(),
	queryFn: async () => await reelvault.server.get(),
	staleTime: 300_000,
	retry: viewerRetry,
});

export const setupQueryOptions = () => ({
	queryKey: viewerKeys.setup(),
	queryFn: async () => await reelvault.setup.get(),
	staleTime: 300_000,
	retry: viewerRetry,
});

export const announcementQueryOptions = () => ({
	queryKey: viewerKeys.announcement(),
	queryFn: async () => await reelvault.announcement.get(),
	staleTime: 300_000,
	retry: viewerRetry,
});

export const permissionsQueryOptions = () => ({
	queryKey: viewerKeys.permissions(),
	queryFn: async () => await reelvault.me.getPermissions(),
	staleTime: 300_000,
	retry: viewerRetry,
});

export const navigationQueryOptions = () => ({
	queryKey: viewerKeys.navigation(),
	queryFn: async () => await reelvault.me.getNavigation(),
	staleTime: 300_000,
	retry: viewerRetry,
});

/** How far a bootstrap goes: only the public slices, identity, permissions, or the whole shell view. */
export type ViewerScope = "public" | "none" | "permissions" | "full";

export interface ViewerLoaderOptions {
	/** How far the bootstrap goes. Defaults to the whole shell view. */
	scope?: ViewerScope;
	/** Read the `/server` and announcement slices with setup (the root warm-up; guards do not read them). */
	publicSlices?: boolean;
	/**
	 * Start `/me` with setup instead of after it. Only the root warm-up sets
	 * this: it must not spend a serial RTT before the shell can mount. Guards
	 * keep the default so a settled signed-out answer never probes `/me`.
	 */
	eagerIdentity?: boolean;
}

export interface ViewerAccessSlices {
	permissions: MePermissions;
	/** Null for the `"permissions"` scope, which never reads navigation. */
	navigation: MeNavigation | null;
}

/** The `/me` identity the loader resolves: who is signed in and the active profile. */
export interface ViewerIdentity {
	user: AuthUser | null;
	profile: AuthProfile | null;
}

export interface ViewerLoader {
	/** Setup (plus the requested public slices, in parallel with it). */
	loadSetup(): Promise<SetupState>;
	/** `/me` once setup says a session is expected; null when setup settles signed out. */
	loadIdentity(): Promise<ViewerIdentity | null>;
	/** Permissions (and navigation for the full scope) once a user exists; null otherwise. */
	loadAccess(): Promise<ViewerAccessSlices | null>;
	/** Every phase in dependency order — the root warm-up's single entry. */
	loadAll(): Promise<void>;
}

const SETUP_ANONYMOUS_STEPS: ReadonlySet<SetupState["next"]> = new Set(["setup", "login"]);

/**
 * The one non-hook viewer bootstrap. Public slices resolve in parallel; `/me`
 * waits for setup unless the caller opts into the root's eager start; the
 * session-dependent access slices then resolve in parallel. The phases are
 * memoized, so a caller can decide between them on the same reads instead of
 * issuing them twice. `useViewer` reads the same cache entries.
 */
export function createViewerLoader(client: QueryClient, options: ViewerLoaderOptions = {}): ViewerLoader {
	const scope = options.scope ?? "full";
	const setupPromise = client.query(setupQueryOptions());
	const publicPromise = options.publicSlices
		? Promise.all([client.query(serverQueryOptions()), client.query(announcementQueryOptions())])
		: null;
	const eagerMe = options.eagerIdentity && scope !== "public" ? client.query(currentProfileQueryOptions()) : null;

	let identityPromise: Promise<ViewerIdentity | null> | undefined;
	let accessPromise: Promise<ViewerAccessSlices | null> | undefined;

	const loadIdentity = () =>
		(identityPromise ??= (async (): Promise<ViewerIdentity | null> => {
			const setup = await setupPromise;
			if (SETUP_ANONYMOUS_STEPS.has(setup.next)) {
				// An eager `/me` is already in flight; its signed-out answer is not
				// part of the anonymous viewer, so its rejection is absorbed here.
				await eagerMe?.catch(() => null);

				return null;
			}

			return eagerMe ? await eagerMe : await client.query(currentProfileQueryOptions());
		})());

	const loadAccess = () =>
		(accessPromise ??= (async () => {
			if (scope === "public" || scope === "none") return null;

			const me = await loadIdentity();
			if (!me?.user) return null;

			const permissions = client.query(permissionsQueryOptions());
			if (scope === "permissions") return { permissions: await permissions, navigation: null };

			const [resolvedPermissions, navigation] = await Promise.all([permissions, client.query(navigationQueryOptions())]);

			return { permissions: resolvedPermissions, navigation };
		})());

	const loadAll = async (): Promise<void> => {
		await Promise.all([setupPromise, publicPromise]);
		await loadIdentity();
		await loadAccess();
	};

	return { loadSetup: () => setupPromise, loadIdentity, loadAccess, loadAll };
}

/**
 * The scope each route class warms, in one place: no session probe on the
 * signed-out pages, no navigation on the player (it never renders the shell
 * menus), no access reads on the auth screens.
 */
export function viewerScopeForPath(pathname: string): ViewerScope {
	if (isPublicNoSessionPath(pathname)) return "public";
	if (pathname.startsWith("/auth/")) return "none";
	if (pathname.startsWith("/player/")) return "permissions";

	return "full";
}

/** The root warm-up: public slices in parallel, eager identity, then the route's access slices. */
export function warmViewer(client: QueryClient, scope: ViewerScope): Promise<void> {
	return createViewerLoader(client, { scope, publicSlices: true, eagerIdentity: scope !== "public" }).loadAll();
}

interface ViewerSlices {
	server: ServerInfo | undefined;
	setup: SetupState | undefined;
	announcement: Announcement | null | undefined;
	me: ViewerIdentity | undefined;
	access: MePermissions | null;
	navigation: MeNavigation | undefined;
	setupNext: SetupState["next"] | undefined;
}

/** The composed viewer is null until the slices its branch needs have loaded. */
function composeViewer(slices: ViewerSlices): Viewer | null {
	const { server, setup, announcement, me, access, navigation, setupNext } = slices;
	if (server === undefined || setup === undefined || announcement === undefined) return null;

	const publicSlices = { server, setup, announcement };
	const signedOut = setupNext !== undefined && (SETUP_ANONYMOUS_STEPS.has(setupNext) || (me !== undefined && !me.user));
	if (signedOut) return { ...publicSlices, session: null, navigation: ANONYMOUS_NAVIGATION };

	const session = me?.user && access ? { user: me.user, profile: me.profile, ...access } : null;

	return session && navigation !== undefined ? { ...publicSlices, session, navigation } : null;
}

/**
 * The single source of viewer authorization: permissions and capabilities come
 * from the server, never from a client-side role guess. The viewer itself is
 * composed from the slice entries the loader warms — there is no second cache
 * entry duplicating them.
 */
export function useViewer() {
	const serverQuery = useQuery(serverQueryOptions());
	const setupQuery = useQuery(setupQueryOptions());
	const announcementQuery = useQuery(announcementQueryOptions());

	const next = setupQuery.data?.next;
	const identityEnabled = next !== undefined && !SETUP_ANONYMOUS_STEPS.has(next);
	const meQuery = useQuery({ ...currentProfileQueryOptions(), enabled: identityEnabled });
	const hasUser = Boolean(meQuery.data?.user);
	const permissionsQuery = useQuery({ ...permissionsQueryOptions(), enabled: hasUser });
	const navigationQuery = useQuery({ ...navigationQueryOptions(), enabled: hasUser });

	const access = hasUser ? (permissionsQuery.data ?? null) : null;
	const session: ViewerSession | null =
		meQuery.data?.user && access ? { user: meQuery.data.user, profile: meQuery.data.profile, ...access } : null;
	const viewer = composeViewer({
		server: serverQuery.data,
		setup: setupQuery.data,
		announcement: announcementQuery.data,
		me: meQuery.data,
		access,
		navigation: navigationQuery.data,
		setupNext: next,
	});

	const permissions = session?.permissions ?? [];
	const queries = [serverQuery, setupQuery, announcementQuery, meQuery, permissionsQuery, navigationQuery];
	const failure = queries.find((query) => query.isError);

	function hasPermission(permission: Permission): boolean {
		return permissions.includes(permission);
	}

	async function refetch(): Promise<void> {
		await Promise.all([
			serverQuery.refetch(),
			setupQuery.refetch(),
			announcementQuery.refetch(),
			...(identityEnabled ? [meQuery.refetch()] : []),
			...(hasUser ? [permissionsQuery.refetch(), navigationQuery.refetch()] : []),
		]);
	}

	return {
		viewer,
		session: viewer?.session ?? null,
		setup: viewer?.setup ?? null,
		navigation: viewer?.navigation ?? null,
		permissions,
		capabilities: session?.capabilities ?? DISABLED_CAPABILITIES,
		isLoading: queries.some((query) => query.isLoading),
		isFetching: queries.some((query) => query.isFetching),
		isError: failure !== undefined,
		error: failure?.error instanceof Error ? failure.error : null,
		refetch,
		hasPermission,
		isAdmin: hasPermission("admin.access"),
	};
}

/** The banner's slice only — subscribing this never fetches the rest of the viewer. */
export function useAnnouncement() {
	return useQuery(announcementQueryOptions());
}

/** Navigation slice only — shell surfaces subscribe this instead of the composite viewer. */
export function useMeNavigation() {
	const query = useQuery(navigationQueryOptions());

	return {
		navigation: query.data ?? null,
		isLoading: query.isLoading,
	};
}

/** Permissions/capabilities slice only (e.g. the player's cast capability). */
export function useMePermissions() {
	const query = useQuery(permissionsQueryOptions());
	const permissions = query.data?.permissions ?? [];

	function hasPermission(permission: Permission): boolean {
		return permissions.includes(permission);
	}

	return {
		permissions,
		capabilities: query.data?.capabilities ?? DISABLED_CAPABILITIES,
		isLoading: query.isLoading,
		isError: query.isError,
		error: query.error instanceof Error ? query.error : null,
		hasPermission,
		isAdmin: hasPermission("admin.access"),
	};
}

/** Admin access from the server-granted permissions alone, never from a role string. */
export function useIsAdmin(): boolean {
	return useMePermissions().isAdmin;
}
