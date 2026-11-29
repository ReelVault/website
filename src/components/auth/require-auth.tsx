import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, startTransition, useEffect } from "react";
import { useViewer } from "@/client/hooks/use-viewer";
import { AccessDeniedState, ServerUnreachableState } from "@/components/auth/auth-state-screens";
import { LoadingScreen } from "@/components/loading-screen";
import { detach } from "@/lib/detach";
import { guardFailureKind } from "@/utils/auth-error-state";

export function RequireAuth({ children, requireProfile }: { children: ReactNode; requireProfile?: boolean }) {
	const navigate = useNavigate();
	const { session, isLoading, isFetching, isError, error, refetch } = useViewer();
	const user = session?.user ?? null;
	const profile = session?.profile ?? null;
	const isAuthorized = Boolean(user && (!requireProfile || profile));
	const failureKind = isError ? guardFailureKind(error) : null;

	useEffect(() => {
		if (isLoading || (!isAuthorized && isFetching)) return;

		// Three distinct states: a network failure keeps the user on a retry
		// screen, an expired session goes to login with a translated notice, and
		// a settled access refusal shows the no-access screen. None of them
		// treats "server unreachable" as a signed-out visitor.
		if (failureKind === "network" || failureKind === "denied") return;

		if (failureKind === "expired") {
			startTransition(() => navigate({ to: "/auth/login", search: { reason: "session_expired" }, replace: true }));

			return;
		}

		if (!user) {
			startTransition(() => navigate({ to: "/auth/login", replace: true }));
		} else if (requireProfile && !profile) {
			startTransition(() => navigate({ to: "/auth/profiles", replace: true }));
		}
	}, [user, profile, isLoading, isFetching, requireProfile, navigate, isAuthorized, failureKind]);

	if (failureKind === "network") {
		return <ServerUnreachableState error={error} onRetry={() => detach(refetch())} />;
	}

	if (failureKind === "denied") {
		return <AccessDeniedState onBack={() => startTransition(() => navigate({ to: "/dashboard", replace: true }))} />;
	}

	if (isLoading || (!isAuthorized && isFetching) || !isAuthorized) {
		return <LoadingScreen />;
	}

	return <>{children}</>;
}
