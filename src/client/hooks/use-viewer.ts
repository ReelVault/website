import type { Announcement, AuthProfile, AuthUser, MeNavigation, MePermissions, Permission, ServerInfo, SetupState } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { type QueryClient, type QueryFunctionContext, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { authKeys, viewerKeys } from "../utils/query-keys";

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

/**
 * A 401/403/404 is a settled answer, not a transient failure. The SDK already
 * retries network errors once; one retry here keeps the total bounded.
 */
const viewerRetry = (failureCount: number, error: unknown): boolean => {
	if (error instanceof ReelVaultError && (error.status === 401 || error.status === 403 || error.status === 404)) return false;

	return failureCount < 1;
};

/** Bare `/server` form only: capabilities are read from `/me/permissions` (`session.capabilities`), never from here. */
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

/**
 * Reads the server, setup state and announcement in parallel (all public), then,
 * only when a session exists, the caller's identity, permissions and navigation
 * in parallel. Profile preferences are not read here: `useProfilePreferences`
 * owns that cache entry, and no shell consumer reads them off the viewer.
 */
async function loadViewer(client: QueryClient): Promise<Viewer> {
	const [server, setup, announcement] = await Promise.all([
		client.query(serverQueryOptions()),
		client.query(setupQueryOptions()),
		client.query(announcementQueryOptions()),
	]);

	if (setup.next === "setup" || setup.next === "login") {
		return { server, setup, session: null, navigation: ANONYMOUS_NAVIGATION, announcement };
	}

	// `/me` goes through the shared cache entry the shell's `useCurrentUser` reads (and the root guard warms
	// in parallel), so the three reads below cost one request, not two.
	const [me, access, navigation] = await Promise.all([
		client.query({ queryKey: authKeys.me(), queryFn: async () => await reelvault.me.get(), staleTime: 300_000 }),
		client.query(permissionsQueryOptions()),
		client.query(navigationQueryOptions()),
	]);
	return {
		server,
		setup,
		session: me.user ? { user: me.user, profile: me.profile, ...access } : null,
		navigation,
		announcement,
	};
}

/**
 * Shared query options so router guards and other non-hook callers resolve the
 * exact same viewer entry as `useViewer`.
 */
export const viewerQueryOptions = () => ({
	queryKey: viewerKeys.viewer(),
	queryFn: async ({ client }: QueryFunctionContext) => await loadViewer(client),
	staleTime: 300_000,
	retry: viewerRetry,
});

/**
 * The single source of viewer authorization: permissions and capabilities come
 * from the server, never from a client-side role guess.
 */
export function useViewer() {
	const query = useQuery(viewerQueryOptions());
	const session = query.data?.session ?? null;
	const permissions = session?.permissions ?? [];

	function hasPermission(permission: Permission): boolean {
		return permissions.includes(permission);
	}

	return {
		viewer: query.data ?? null,
		session,
		setup: query.data?.setup ?? null,
		navigation: query.data?.navigation ?? null,
		permissions,
		capabilities: session?.capabilities ?? {},
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		isError: query.isError,
		error: query.error instanceof Error ? query.error : null,
		refetch: query.refetch,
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
		capabilities: query.data?.capabilities ?? {},
		isLoading: query.isLoading,
		isError: query.isError,
		error: query.error instanceof Error ? query.error : null,
		hasPermission,
		isAdmin: hasPermission("admin.access"),
	};
}
