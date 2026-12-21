import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { type ReactNode, startTransition } from "react";

import { permissionsQueryOptions } from "@/client/hooks/use-viewer";
import { AuthOutcomeScreen } from "@/components/auth/auth-outcome-screen";
import { LoadingScreen } from "@/components/loading-screen";
import { detach } from "@/lib/detach";
import { resolveAuthOutcome } from "@/utils/auth-outcome";
import { safeInternalPath } from "@/utils/safe-link";

/**
 * Live demotion check for the admin area. Entry is decided earlier: the
 * `/admin` route's `beforeLoad` resolves the same outcome (including
 * `requireAdmin`) before the admin chunk loads, so a non-admin deep link
 * never downloads it. This guard only re-renders the verdict when the
 * permissions cache changes while the area is open — a revoked
 * `admin.access` renders the same dashboard redirect `beforeLoad` would
 * have thrown, from render, never from an effect.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
	const navigate = useNavigate();
	const location = useLocation();
	const redirectTarget = safeInternalPath(location.href);
	const permissions = useQuery(permissionsQueryOptions());

	// A failed background refetch keeps the last settled permissions: only a
	// read with no data at all surfaces its failure as a screen.
	const failureError: unknown = permissions.data || !permissions.isError ? undefined : permissions.error;
	const outcome = resolveAuthOutcome({
		permissions: permissions.data?.permissions ?? null,
		error: failureError,
		requireAdmin: true,
	});

	if (permissions.isLoading) {
		return <LoadingScreen />;
	}

	return (
		<AuthOutcomeScreen
			outcome={outcome}
			redirectTarget={redirectTarget}
			error={failureError instanceof Error ? failureError : null}
			onRetry={() => detach(() => permissions.refetch())}
			onBack={() => startTransition(() => navigate({ to: "/dashboard", replace: true }))}
		>
			{children}
		</AuthOutcomeScreen>
	);
}
