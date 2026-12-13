import type { ReactNode } from "react";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { ShieldOffIcon } from "@/components/eager-icons";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

/**
 * `nested` renders a plain `<div>`: the screen sits inside a layout's own
 * `<main>` landmark, which stays the page's single main. Standalone screens
 * (the default) are the sole landmark themselves.
 */
interface AuthStateScreenProps {
	nested?: boolean;
}

function AuthStateShell({ nested, children }: AuthStateScreenProps & { children: ReactNode }) {
	const Shell = nested ? "div" : "main";
	// Standalone, this screen is the page's only landmark, so it carries the
	// shared skip-link/focus anchor itself; nested, the layout's main has it.
	const shellAnchor = nested ? {} : { id: "main-content", tabIndex: -1 };

	return (
		<Shell {...shellAnchor} className="bg-background flex min-h-svh items-center justify-center p-6">
			{children}
		</Shell>
	);
}

/** Shared offline screen: a retry, never a password form. */
export function ServerUnreachableState({ error, onRetry, nested }: { error?: Error | null; onRetry: () => void } & AuthStateScreenProps) {
	return (
		<AuthStateShell nested={nested}>
			<AppErrorState
				title={m.auth_server_unreachable_title()}
				description={m.auth_server_unreachable_desc()}
				error={error}
				onRetry={onRetry}
				className="max-w-md"
			/>
		</AuthStateShell>
	);
}

/** Shared no-access screen for a settled server refusal (403 / denied code). */
export function AccessDeniedState({ onBack, nested }: { onBack: () => void } & AuthStateScreenProps) {
	return (
		<AuthStateShell nested={nested}>
			<AppEmptyState
				icon={ShieldOffIcon}
				title={m.auth_no_access_title()}
				description={m.auth_no_access_desc()}
				action={
					<Button type="button" onClick={onBack}>
						{m.common_back()}
					</Button>
				}
				className="max-w-md"
			/>
		</AuthStateShell>
	);
}
