import { ReelVaultError } from "@reelvault/sdk/client";
import { useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { authKeys } from "../utils/query-keys";
import { useMePermissions } from "./use-viewer";

/** Query options for the /me entry used by `useCurrentUser`. */
export const currentProfileQueryOptions = () => ({
	queryKey: authKeys.me(),
	queryFn: async () => {
		const result = await reelvault.me.get();

		return result;
	},
	staleTime: 300_000,
	// A signed-out visitor produces a 401 by design — retrying only doubles the
	// console noise (and the load) for an answer that will not change.
	retry: (failureCount: number, error: unknown): boolean => {
		if (error instanceof ReelVaultError && error.status === 401) return false;

		return failureCount < 1;
	},
});

function useCurrentProfile(enabled = true) {
	return useQuery({ ...currentProfileQueryOptions(), enabled });
}

/** The `/me` profile slice only — the policy hint's source, without the composite viewer. */
export function useSessionProfile() {
	const query = useCurrentProfile();

	return query.data?.profile ?? null;
}

export function useCurrentUser(options?: { enabled?: boolean }) {
	const query = useCurrentProfile(options?.enabled ?? true);

	return {
		user: query.data?.user ?? null,
		profile: query.data?.profile ?? null,
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		isError: query.isError,
		error: query.error instanceof Error ? query.error : null,
		refetch: query.refetch,
		isAuthenticated: !!query.data?.user,
	};
}

export function useIsAdmin(): boolean {
	return useMePermissions().isAdmin;
}
