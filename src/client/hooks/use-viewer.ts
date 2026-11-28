import type { BootstrapResponse, Permission } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { viewerKeys } from "../utils/query-keys";

/**
 * Shared query options so router guards and other non-hook callers resolve the
 * exact same bootstrap entry as `useViewer`.
 */
export const viewerQueryOptions = () => ({
	queryKey: viewerKeys.bootstrap(),
	queryFn: async (): Promise<BootstrapResponse> => await reelvault.bootstrap.get(),
	staleTime: 300_000,
	// Bootstrap is public, so 401/403/404 is a settled answer, not a transient
	// failure. The SDK already retries network errors once; one retry here keeps
	// the total bounded.
	retry: (failureCount: number, error: unknown): boolean => {
		if (error instanceof ReelVaultError && (error.status === 401 || error.status === 403 || error.status === 404)) return false;

		return failureCount < 1;
	},
});

/**
 * The single source of viewer authorization: permissions and capabilities come
 * from the server bootstrap, never from a client-side role guess.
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
