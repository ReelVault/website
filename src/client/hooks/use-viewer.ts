import type {
	Announcement,
	AuthProfile,
	AuthUser,
	MeNavigation,
	MePermissions,
	Permission,
	ProfilePreferences,
	ServerInfo,
	SetupState,
} from "@reelvault/sdk";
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
	preferences: { effective: ProfilePreferences } | null;
	announcement?: Announcement | null;
}

const ANONYMOUS_NAVIGATION: MeNavigation = { admin: [], user: [], hidden: [], pluginPages: [] };

/**
 * Reads the server, setup state and announcement in parallel (all public), then,
 * only when a session exists, the caller's identity, permissions, navigation and
 * the active profile's preferences in parallel.
 */
async function loadViewer(client: QueryClient): Promise<Viewer> {
	const [server, setup, announcement] = await Promise.all([
		reelvault.server.get({ include: ["capabilities"] }),
		reelvault.setup.get(),
		reelvault.announcement.get(),
	]);

	if (setup.next === "setup" || setup.next === "login") {
		return { server, setup, session: null, navigation: ANONYMOUS_NAVIGATION, preferences: null, announcement };
	}

	// `/me` goes through the shared cache entry the shell's `useCurrentUser` reads (and the root guard warms
	// in parallel), so the three reads below cost one request, not two.
	const [me, access, navigation] = await Promise.all([
		client.query({ queryKey: authKeys.me(), queryFn: async () => await reelvault.me.get(), staleTime: 300_000 }),
		reelvault.me.getPermissions(),
		reelvault.me.getNavigation(),
	]);
	const profile = me.profile;
	const effective = profile ? await reelvault.profiles.getPreferences(profile.id) : null;

	return {
		server,
		setup,
		session: me.user ? { user: me.user, profile, ...access } : null,
		navigation,
		preferences: effective ? { effective } : null,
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
	// A 401/403/404 is a settled answer, not a transient
	// failure. The SDK already retries network errors once; one retry here keeps
	// the total bounded.
	retry: (failureCount: number, error: unknown): boolean => {
		if (error instanceof ReelVaultError && (error.status === 401 || error.status === 403 || error.status === 404)) return false;

		return failureCount < 1;
	},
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
