import { useQuery } from "@tanstack/react-query";

import { localApi } from "../local-api";
import { adminKeys } from "../utils/query-keys";

/** Server dryRun preview of what deleting an account removes; fetched only while its confirmation is open. */
export function useAdminDeleteUserPreview(userId: string | null | undefined) {
	return useQuery({
		queryKey: adminKeys.deleteUserPreview(userId ?? "none"),
		queryFn: async () => await localApi.previewDeleteUser(userId ?? ""),
		enabled: Boolean(userId),
		retry: false,
		staleTime: 0,
		gcTime: 0,
	});
}

/** Server dryRun preview of what deleting one profile removes; fetched only while its confirmation is open. */
export function useAdminDeleteProfilePreview(userId: string, profileId: string | null | undefined) {
	return useQuery({
		queryKey: adminKeys.deleteProfilePreview(userId, profileId ?? "none"),
		queryFn: async () => await localApi.previewDeleteProfile(userId, profileId ?? ""),
		enabled: Boolean(userId && profileId),
		retry: false,
		staleTime: 0,
		gcTime: 0,
	});
}
