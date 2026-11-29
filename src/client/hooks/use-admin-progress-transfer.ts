import { useMutation, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { adminProgressTransferApi, type ProgressTransferBody } from "../admin-progress-transfer-api";
import { adminKeys, profileKeys } from "../utils/query-keys";

/** Preview is read-only; the transfer is audited by the server and reported through a toast. */
export function useAdminProgressTransfer(userId: string) {
	const queryClient = useQueryClient();

	const previewMutation = useMutation({
		mutationFn: (body: ProgressTransferBody) => adminProgressTransferApi.preview(userId, body),
		onError: (error) => toastError(m.admin_users_transfer_preview_failed(), error),
	});

	const transferMutation = useMutation({
		mutationFn: (body: ProgressTransferBody) => adminProgressTransferApi.transfer(userId, body),
		onSuccess: async () => {
			toast.success(m.admin_users_transfer_done());
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: profileKeys.adminUserProfiles(userId) }),
				queryClient.invalidateQueries({ queryKey: adminKeys.userFull(userId) }),
			]);
		},
		onError: (error) => toastError(m.admin_users_transfer_failed(), error),
	});

	return { previewMutation, transferMutation };
}
