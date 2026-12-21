import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { type ReactNode, startTransition } from "react";

import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { setupQueryOptions } from "@/client/hooks/use-viewer";
import { AuthOutcomeScreen } from "@/components/auth/auth-outcome-screen";
import { LoadingScreen } from "@/components/loading-screen";
import { detach } from "@/lib/detach";
import { resolveAuthOutcome } from "@/utils/auth-outcome";
import { safeInternalPath } from "@/utils/safe-link";

/**
 * Live layout guard. The router's `beforeLoad` already resolved the same
 * `resolveAuthOutcome` verdict before this layout rendered (deep links and
 * in-app transitions alike); this component only re-renders that verdict
 * when the cached identity changes underneath an open page — an expired
 * session, a removed profile, a refused read. It renders the outcome via
 * `AuthOutcomeScreen` and never navigates imperatively from an effect.
 */
export function RequireAuth({ children, requireProfile }: { children: ReactNode; requireProfile?: boolean }) {
	const navigate = useNavigate();
	const location = useLocation();
	// Carry the current page through sign-in/profile selection (validated to an
	// internal path) so a live invalidation does not lose the deep link.
	const redirectTarget = safeInternalPath(location.href);
	const setup = useQuery(setupQueryOptions());
	const me = useCurrentUser();

	// Identity failures take precedence over the setup read (the `/me` error
	// is the one the visitor's session actually turned on); the resolver
	// still lets a settled setup login/setup answer win over both.
	let failureError: unknown;
	if (me.isError) {
		failureError = me.error;
	} else if (setup.isError) {
		failureError = setup.error;
	}
	const outcome = resolveAuthOutcome({
		setup: setup.data ?? null,
		me: { user: me.user, profile: me.profile },
		error: failureError,
		requireProfile,
	});

	if (setup.isLoading || me.isLoading) {
		return <LoadingScreen />;
	}

	return (
		<AuthOutcomeScreen
			outcome={outcome}
			redirectTarget={redirectTarget}
			error={failureError instanceof Error ? failureError : null}
			onRetry={() =>
				detach(
					(async () => {
						await Promise.all([setup.refetch(), me.refetch()]);
					})(),
				)
			}
			onBack={() => startTransition(() => navigate({ to: "/dashboard", replace: true }))}
		>
			{children}
		</AuthOutcomeScreen>
	);
}
