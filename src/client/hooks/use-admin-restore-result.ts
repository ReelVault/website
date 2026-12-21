import { ReelVaultError } from "@reelvault/sdk/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";

import { localApi } from "../local-api";
import { adminKeys } from "../utils/query-keys";

/** The one-time terminal outcome of the last database restore, consumed once after restart. */
export function useAdminRestoreResult() {
	const queryClient = useQueryClient();
	const query = useQuery({
		queryKey: adminKeys.databaseRestoreResult(),
		queryFn: async () => {
			try {
				return await localApi.getRestoreResult();
			} catch (error) {
				if (error instanceof ReelVaultError && error.status === 404) return null;
				throw error;
			}
		},
		retry: false,
		staleTime: 0,
	});

	const acknowledgeMutation = useMutation({
		mutationFn: () => localApi.acknowledgeRestoreResult(),
		onSuccess: () => {
			queryClient.setQueryData(adminKeys.databaseRestoreResult(), null);
		},
		onError: (error) => {
			if (error instanceof ReelVaultError && error.status === 404) {
				queryClient.setQueryData(adminKeys.databaseRestoreResult(), null);

				return;
			}
			toastError(m.admin_database_restore_result_ack_failed(), error);
		},
	});

	return {
		notice: query.data ?? null,
		isLoading: query.isLoading,
		acknowledge: acknowledgeMutation.mutateAsync,
		isAcknowledging: acknowledgeMutation.isPending,
	};
}
