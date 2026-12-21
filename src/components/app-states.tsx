import { ReelVaultError } from "@reelvault/sdk/client";
import { cn } from "cn";
import type { ComponentType, ReactNode } from "react";

import { CopyIcon } from "@/components/copy-icon";
import { CircleAlertIcon } from "@/components/eager-icons";
import { RefreshCwIcon } from "@/components/router/route-screen-icons";
import { SdkErrorMessage } from "@/components/sdk-error-message";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";

type StateIcon = ComponentType<{ className?: string }>;

export function AppLoadingState({ label = m.components_states_loading(), className }: { label?: string; className?: string }) {
	return (
		<div className={cn("flex min-h-48 flex-col items-center justify-center gap-3 text-center", className)} aria-busy="true">
			<Spinner aria-label={label} />
			<span className="text-muted-foreground text-sm">{label}</span>
		</div>
	);
}

/** Request reference plus a copyable diagnostics summary for server errors. */
function ErrorDiagnostics({ error }: { error: Error | null | undefined }) {
	const { hasCopied, copy } = useCopyToClipboard();
	if (!(error instanceof ReelVaultError) || error.requestId === undefined || error.requestId === "") return null;

	const diagnostics = [
		`status=${error.status}`,
		`code=${error.code ?? "unknown"}`,
		`requestId=${error.requestId}`,
		`method=${error.method ?? "unknown"}`,
		`url=${error.url}`,
	].join("\n");

	return (
		<div className="mt-1 flex flex-wrap items-center gap-2">
			<span className="text-muted-foreground font-mono text-xs">{m.error_request_id({ id: error.requestId })}</span>
			<Button type="button" variant="ghost" size="sm" onClick={() => detach(copy(diagnostics, m.error_copy_diagnostics()))}>
				<CopyIcon copied={hasCopied} />
				{m.error_copy_diagnostics()}
			</Button>
		</div>
	);
}

export function AppErrorState({
	title = m.components_states_failed_to_load(),
	description = m.components_states_try_again_later(),
	error,
	onRetry,
	className,
}: {
	title?: string;
	description?: ReactNode;
	error?: Error | null;
	onRetry?: () => void;
	className?: string;
}) {
	return (
		<Alert variant="destructive" className={cn("flex flex-col items-start gap-2", className)} aria-live="assertive">
			<div className="flex w-full items-start gap-2.5">
				<CircleAlertIcon aria-hidden="true" className="text-destructive mt-0.5 size-4 shrink-0" />
				<div className="min-w-0 flex-1 space-y-0.5">
					<AlertTitle>{title}</AlertTitle>
					<AlertDescription>
						<SdkErrorMessage error={error} fallback={description} />
					</AlertDescription>
					<ErrorDiagnostics error={error} />
				</div>
			</div>
			{onRetry !== undefined && (
				<Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-1">
					<RefreshCwIcon className="mr-1 size-3" />
					{m.common_try_again()}
				</Button>
			)}
		</Alert>
	);
}

export function AppEmptyState({
	title,
	description,
	action,
	icon: Icon,
	variant = "panel",
	className,
}: {
	title: string;
	description?: ReactNode;
	action?: ReactNode;
	icon?: StateIcon;
	/** `inline` drops the dashed frame and the minimum height for hints that sit in the page flow. */
	variant?: "panel" | "inline";
	className?: string;
}) {
	return (
		<Empty className={cn(variant === "panel" ? "min-h-48" : "min-h-0 border-0 py-10", className)}>
			<EmptyHeader>
				{Icon !== undefined && (
					<EmptyMedia variant="icon">
						<Icon aria-hidden="true" />
					</EmptyMedia>
				)}
				<EmptyTitle>{title}</EmptyTitle>
				{description !== undefined && <EmptyDescription>{description}</EmptyDescription>}
			</EmptyHeader>
			{action !== undefined && <EmptyContent>{action}</EmptyContent>}
		</Empty>
	);
}
