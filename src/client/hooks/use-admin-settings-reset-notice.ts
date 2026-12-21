import { ReelVaultError } from "@reelvault/sdk/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";

import { localApi } from "../local-api";
import { adminSettingsKeys } from "../utils/query-keys";

/** One-time notice naming settings that fell back to defaults after a rollback. */
export function useAdminSettingsResetNotice() {
	const queryClient = useQueryClient();
	const query = useQuery({
		queryKey: adminSettingsKeys.resetNotice(),
		queryFn: async () => {
			try {
				return await localApi.getSettingsResetNotice();
			} catch (error) {
				if (error instanceof ReelVaultError && error.status === 404) return null;
				throw error;
			}
		},
		retry: false,
		staleTime: 0,
	});

	const acknowledgeMutation = useMutation({
		mutationFn: () => localApi.acknowledgeSettingsResetNotice(),
		onSuccess: () => {
			queryClient.setQueryData(adminSettingsKeys.resetNotice(), null);
		},
		onError: (error) => {
			if (error instanceof ReelVaultError && error.status === 404) {
				queryClient.setQueryData(adminSettingsKeys.resetNotice(), null);

				return;
			}
			toastError(m.admin_settings_reset_notice_ack_failed(), error);
		},
	});

	return {
		notice: query.data ?? null,
		isLoading: query.isLoading,
		acknowledge: acknowledgeMutation.mutateAsync,
		isAcknowledging: acknowledgeMutation.isPending,
	};
}
