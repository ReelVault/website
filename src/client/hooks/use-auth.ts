import { useMutation, useQueryClient } from "@tanstack/react-query";
import { writeDocumentCookie } from "@/lib/document-cookie";
import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { authKeys, pluginKeys, viewerKeys } from "../utils/query-keys";
import { resetWatchlistBatch } from "./use-watchlist";

/** Module-scope so the compiler never sees DOM writes inside the mutation. */
function clearSessionCookies(): void {
	if (typeof document === "undefined") return;

	writeDocumentCookie("better-auth.session_token=; Max-Age=0; path=/;");
	writeDocumentCookie("__Secure-better-auth.session_token=; Max-Age=0; path=/;");
	writeDocumentCookie("current_profile_id=; Max-Age=0; path=/;");
	writeDocumentCookie("profile_unlock=; Max-Age=0; path=/;");
}

/** Session state, the viewer bootstrap and the session-gated plugin UI manifest are the caches an auth change must refresh. */
export function useInvalidateSession() {
	const queryClient = useQueryClient();

	return () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: authKeys.me() }),
			queryClient.invalidateQueries({ queryKey: viewerKeys.all }),
			queryClient.invalidateQueries({ queryKey: pluginKeys.uiManifest() }),
		]);
}

export function useLogin() {
	const invalidateSession = useInvalidateSession();

	return useMutation({
		mutationFn: ({ email, password }: { email: string; password: string }) => reelvault.auth.login({ email, password }),
		onSuccess: invalidateSession,
	});
}

export function useVerifyTotp() {
	const invalidateSession = useInvalidateSession();

	return useMutation({
		mutationFn: (code: string) => reelvault.auth.verifyTwoFactor({ method: "totp", code }),
		onSuccess: invalidateSession,
	});
}

export function useVerifyBackupCode() {
	const invalidateSession = useInvalidateSession();

	return useMutation({
		mutationFn: (code: string) => reelvault.auth.verifyTwoFactor({ method: "backupCode", code }),
		onSuccess: invalidateSession,
	});
}

export function useRegister() {
	// react-doctor-disable-next-line react-doctor/query-mutation-missing-invalidation -- registration redirects to login/verify
	return useMutation({
		mutationFn: ({ username, email, password }: { username: string; email: string; password: string }) =>
			reelvault.auth.register({ username, email, password }),
	});
}

export function useLogout() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () => reelvault.auth.logout(),
		onSuccess: () => {
			clearSessionCookies();

			queryClient.clear();
			resetWatchlistBatch();
		},
		onError: (error) => {
			console.error("Failed to log out", error);
			toastError(m.components_navbar_logout_failed(), error);
		},
	});
}

export function useQuickConnectInitiate() {
	// react-doctor-disable-next-line react-doctor/query-mutation-missing-invalidation -- device pairing initiation
	return useMutation({
		mutationFn: () => reelvault.auth.initiateQuickConnect(),
	});
}

export function useQuickConnectAuthorize() {
	// react-doctor-disable-next-line react-doctor/query-mutation-missing-invalidation -- authorizes external device
	return useMutation({
		mutationFn: (code: string) => reelvault.auth.authorizeQuickConnect(code),
	});
}

/** Reads who started a pending code, before it is authorized. It changes nothing on the server, so nothing is invalidated. */
export function useQuickConnectRequest() {
	// react-doctor-disable-next-line react-doctor/query-mutation-missing-invalidation -- read-only lookup, nothing to invalidate
	return useMutation({
		mutationFn: (code: string) => reelvault.auth.getQuickConnectRequest(code),
	});
}

export function useQuickConnectGenerate() {
	// react-doctor-disable-next-line react-doctor/query-mutation-missing-invalidation -- generates voucher code
	return useMutation({
		mutationFn: () => reelvault.auth.generateQuickConnect(),
	});
}

export function useQuickConnectRedeem() {
	const invalidateSession = useInvalidateSession();

	return useMutation({
		mutationFn: (code: string) => reelvault.auth.redeemQuickConnect(code),
		onSuccess: invalidateSession,
	});
}
