import type { TwoFactorEnrollment } from "@reelvault/sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { authKeys } from "../utils/query-keys";
import { useInvalidateSession } from "./use-auth";

/** SDK-shaped enrollment result of `me.startTwoFactor` (otpauth URI + one-time backup codes). */
export type TwoFactorEnableResult = TwoFactorEnrollment;

export function useTwoFactor() {
	const queryClient = useQueryClient();

	// react-doctor-disable-next-line react-doctor/query-mutation-missing-invalidation -- returns temporary setup secret before verification
	const enableMutation = useMutation({
		mutationFn: async ({ password }: { password: string }): Promise<TwoFactorEnableResult> => {
			return await reelvault.me.startTwoFactor(password);
		},
		onError: (error) => toastError(m.user_incorrect_password(), error),
	});

	const invalidateSession = useInvalidateSession();
	const verifyMutation = useMutation({
		mutationFn: async ({ code }: { code: string }) => await reelvault.me.confirmTwoFactor({ code }),
		onSuccess: invalidateSession,
		onError: (error) => toastError(m.user_invalid_verification_code(), error),
	});

	const disableMutation = useMutation({
		mutationFn: async ({ password }: { password: string }) => {
			return await reelvault.me.disableTwoFactor(password);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: authKeys.me() });
		},
		onError: (error) => toastError(m.user_failed_to_disable_2fa(), error),
	});

	const generateBackupCodesMutation = useMutation({
		mutationFn: async ({ password }: { password: string }): Promise<{ backupCodes: string[] }> => {
			return await reelvault.me.regenerateBackupCodes(password);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: authKeys.backupCodesStatus() });
		},
		onError: (error) => toastError(m.user_incorrect_password(), error),
	});

	return {
		enableMutation,
		verifyMutation,
		disableMutation,
		generateBackupCodesMutation,
	};
}

/** Backup codes the signed-in account can still use. Read only while two-factor is enabled. */
export function useBackupCodesStatus(enabled: boolean) {
	return useQuery({
		queryKey: authKeys.backupCodesStatus(),
		queryFn: () => reelvault.me.getTwoFactor(),
		enabled,
		staleTime: 30_000,
	});
}
