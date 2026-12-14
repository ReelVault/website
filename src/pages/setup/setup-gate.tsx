import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { readResumableStep } from "./setup-resumable";

export function SetupGate({
	statusLoading,
	statusError,
	statusHasData,
	isRequired,
	setupSuccess,
	onRetry,
	children,
}: {
	statusLoading: boolean;
	statusError: boolean;
	statusHasData: boolean;
	isRequired: boolean;
	setupSuccess: boolean;
	onRetry: () => void;
	children: ReactNode;
}) {
	if (statusLoading) return <AppLoadingState label={m.setup_checking_config()} className="min-h-svh" />;

	// A known setup status from the cache keeps the wizard (and the step form
	// already filled in) on screen when a background refetch fails.
	if (statusError && !statusHasData) {
		return (
			<div className="bg-background flex min-h-svh items-center justify-center px-4">
				<AppErrorState title={m.setup_check_config_failed()} onRetry={onRetry} className="max-w-md" />
			</div>
		);
	}

	if (!(isRequired || setupSuccess || readResumableStep() > 0)) {
		return (
			<div className="bg-background flex min-h-svh items-center justify-center px-4">
				<div className="border-border bg-card flex max-w-md flex-col items-center gap-4 rounded-lg border p-6 text-center">
					<h1 className="text-xl font-semibold">{m.setup_already_done()}</h1>
					<p className="text-muted-foreground text-sm">{m.setup_already_done_desc()}</p>
					<Button nativeButton={false} render={<Link to="/auth/login" />}>
						{m.setup_go_to_login()}
					</Button>
				</div>
			</div>
		);
	}

	return <>{children}</>;
}
