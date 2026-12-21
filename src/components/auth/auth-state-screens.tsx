import type { ReactNode } from "react";

import { AppErrorState } from "@/components/app-states";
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

/** Shared no-access screen for a settled server refusal (403 / denied code). Distinct from a plain empty state. */
export function AccessDeniedState({ onBack, nested }: { onBack: () => void } & AuthStateScreenProps) {
	return (
		<AuthStateShell nested={nested}>
			<div
				data-slot="access-denied"
				className="border-destructive/30 bg-card flex max-w-md flex-col items-center gap-4 rounded-xl border p-6 text-center"
			>
				<div className="bg-destructive/10 text-destructive flex size-12 items-center justify-center rounded-full" aria-hidden="true">
					<ShieldOffIcon className="size-6" />
				</div>
				<h1 className="text-xl font-semibold">{m.auth_no_access_title()}</h1>
				<p className="text-muted-foreground text-sm">{m.auth_no_access_desc()}</p>
				<Button type="button" onClick={onBack}>
					{m.common_back()}
				</Button>
			</div>
		</AuthStateShell>
	);
}
