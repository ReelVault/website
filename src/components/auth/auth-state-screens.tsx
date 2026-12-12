import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { ShieldOffIcon } from "@/components/eager-icons";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

/** Shared offline screen: a retry, never a password form. */
export function ServerUnreachableState({ error, onRetry }: { error?: Error | null; onRetry: () => void }) {
	return (
		<main className="bg-background flex min-h-svh items-center justify-center p-6">
			<AppErrorState
				title={m.auth_server_unreachable_title()}
				description={m.auth_server_unreachable_desc()}
				error={error}
				onRetry={onRetry}
				className="max-w-md"
			/>
		</main>
	);
}

/** Shared no-access screen for a settled server refusal (403 / denied code). */
export function AccessDeniedState({ onBack }: { onBack: () => void }) {
	return (
		<main className="bg-background flex min-h-svh items-center justify-center p-6">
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
		</main>
	);
}
