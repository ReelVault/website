import { Navigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { AccessDeniedState, ServerUnreachableState } from "@/components/auth/auth-state-screens";
import type { AuthOutcome } from "@/utils/auth-outcome";

/**
 * Renders one `resolveAuthOutcome` verdict: children when allowed, the
 * matching state screen for network/denied verdicts, or a declarative
 * `<Navigate>` to the verdict's destination (login with the expired
 * reason, profile selection, dashboard for an admin refusal). Shared by
 * the layout guards so the outcome-to-screen mapping exists once.
 */
export function AuthOutcomeScreen({
	outcome,
	redirectTarget,
	error,
	onRetry,
	onBack,
	children,
}: {
	outcome: AuthOutcome;
	redirectTarget: string | undefined;
	error?: Error | null;
	onRetry: () => void;
	onBack: () => void;
	children: ReactNode;
}) {
	if (outcome.kind === "ok") return <>{children}</>;
	if (outcome.kind === "network") return <ServerUnreachableState error={error} onRetry={onRetry} />;
	if (outcome.kind === "denied" && !outcome.redirect) return <AccessDeniedState onBack={onBack} />;
	if (outcome.redirect?.to === "/dashboard") return <Navigate to="/dashboard" replace />;
	if (outcome.redirect?.to === "/auth/profiles") {
		return <Navigate to="/auth/profiles" search={redirectTarget === undefined ? undefined : { redirect: redirectTarget }} replace />;
	}
	if (outcome.redirect?.to === "/auth/login") {
		let search: { reason?: "session_expired"; redirect?: string } | undefined;
		if (outcome.kind === "expired") {
			search = { reason: "session_expired", ...(redirectTarget === undefined ? {} : { redirect: redirectTarget }) };
		} else if (redirectTarget !== undefined) {
			search = { redirect: redirectTarget };
		}

		return <Navigate to="/auth/login" search={search} replace />;
	}

	return null;
}
