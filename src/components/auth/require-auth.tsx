import type { SetupState } from "@reelvault/sdk";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { type ReactNode, startTransition, useEffect } from "react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { setupQueryOptions } from "@/client/hooks/use-viewer";
import { AccessDeniedState, ServerUnreachableState } from "@/components/auth/auth-state-screens";
import { LoadingScreen } from "@/components/loading-screen";
import { detach } from "@/lib/detach";
import { guardFailureKind } from "@/utils/auth-error-state";
import { safeInternalPath } from "@/utils/safe-link";

type MeState = ReturnType<typeof useCurrentUser>;

/**
 * `next` login/setup is the settled signed-out answer (plain login, no
 * expired notice): a 401 from `/me` underneath it must not be reclassified
 * as an expired session. Same discriminator as the router guard.
 */
function authStateOf(setup: UseQueryResult<SetupState, unknown>, me: MeState, requireProfile: boolean | undefined) {
	const noSessionScreen = setup.data?.next === "login" || setup.data?.next === "setup";

	let failureKind: ReturnType<typeof guardFailureKind> | null = null;
	if (!noSessionScreen && me.isError) {
		failureKind = guardFailureKind(me.error);
	} else if (!noSessionScreen && setup.isError) {
		failureKind = guardFailureKind(setup.error);
	}

	return {
		isAuthorized: Boolean(me.user && (!requireProfile || me.profile)),
		failureKind,
		isLoading: setup.isLoading || me.isLoading,
		isFetching: setup.isFetching || me.isFetching,
	};
}

export function RequireAuth({ children, requireProfile }: { children: ReactNode; requireProfile?: boolean }) {
	const navigate = useNavigate();
	const location = useLocation();
	// Carry the current page through sign-in/profile selection (validated to an
	// internal path) so a live invalidation does not lose the deep link.
	const redirectTarget = safeInternalPath(location.href);
	const setup = useQuery(setupQueryOptions());
	const me = useCurrentUser();
	const user = me.user;
	const profile = me.profile;
	const { failureKind, isAuthorized, isLoading, isFetching } = authStateOf(setup, me, requireProfile);

	useEffect(() => {
		if (isLoading || (!isAuthorized && isFetching)) return;

		// Three distinct states: a network failure keeps the user on a retry
		// screen, an expired session goes to login with a translated notice, and
		// a settled access refusal shows the no-access screen. None of them
		// treats "server unreachable" as a signed-out visitor.
		if (failureKind === "network" || failureKind === "denied") return;

		if (failureKind === "expired") {
			startTransition(() =>
				navigate({
					to: "/auth/login",
					search: { reason: "session_expired", ...(redirectTarget === undefined ? {} : { redirect: redirectTarget }) },
					replace: true,
				}),
			);

			return;
		}

		if (!user) {
			startTransition(() =>
				navigate({ to: "/auth/login", ...(redirectTarget === undefined ? {} : { search: { redirect: redirectTarget } }), replace: true }),
			);
		} else if (requireProfile && !profile) {
			startTransition(() =>
				navigate({
					to: "/auth/profiles",
					...(redirectTarget === undefined ? {} : { search: { redirect: redirectTarget } }),
					replace: true,
				}),
			);
		}
	}, [user, profile, isLoading, isFetching, requireProfile, navigate, isAuthorized, failureKind, redirectTarget]);

	// A network failure during a background revalidation keeps the app mounted
	// for a user whose authorization is still cached; only without one does it
	// replace the tree with the unreachable screen.
	if (failureKind === "network" && !isAuthorized) {
		const failureError = me.error ?? (setup.error instanceof Error ? setup.error : null);

		return (
			<ServerUnreachableState
				error={failureError}
				onRetry={() =>
					detach(
						(async () => {
							await Promise.all([setup.refetch(), me.refetch()]);
						})(),
					)
				}
			/>
		);
	}

	if (failureKind === "denied") {
		return <AccessDeniedState onBack={() => startTransition(() => navigate({ to: "/dashboard", replace: true }))} />;
	}

	if (isLoading || (!isAuthorized && isFetching) || !isAuthorized) {
		return <LoadingScreen />;
	}

	return <>{children}</>;
}
