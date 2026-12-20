import type { AdminDeleteImpact } from "@/client/local-api";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";
import { formatNumber } from "@/utils/format-utils";

interface DeleteImpactSummaryProps {
	impact: AdminDeleteImpact | undefined;
	isLoading: boolean;
	error?: Error | null | undefined;
	onRetry?: (() => void) | undefined;
}

/** Server dry-run counts shown inside a delete confirmation before the action can be confirmed. */
export function DeleteImpactSummary({ impact, isLoading, error, onRetry }: DeleteImpactSummaryProps) {
	if (isLoading) {
		return (
			<p role="status" className="text-muted-foreground flex items-center gap-2 text-xs">
				<Spinner className="size-3.5" aria-hidden="true" />
				{m.admin_users_delete_preview_loading()}
			</p>
		);
	}

	if (error) {
		return (
			<div role="alert" className="flex flex-wrap items-center gap-2 text-xs">
				<span className="text-destructive">{m.admin_users_delete_preview_failed()}</span>
				{onRetry && (
					<Button type="button" variant="outline" size="sm" onClick={onRetry}>
						{m.common_try_again()}
					</Button>
				)}
			</div>
		);
	}

	if (!impact) return null;

	return (
		<div className="flex flex-col gap-1.5 text-xs">
			<p className="text-foreground font-medium">{m.admin_users_delete_preview_title()}</p>
			<dl className="text-muted-foreground grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
				<div>
					<dt>{m.admin_users_delete_preview_profiles()}</dt>
					<dd className="text-foreground font-medium">{formatNumber(impact.profiles)}</dd>
				</div>
				<div>
					<dt>{m.admin_users_delete_preview_sessions()}</dt>
					<dd className="text-foreground font-medium">{formatNumber(impact.sessions)}</dd>
				</div>
				<div>
					<dt>{m.admin_users_delete_preview_files()}</dt>
					<dd className="text-foreground font-medium">{formatNumber(impact.files)}</dd>
				</div>
				<div>
					<dt>{m.admin_users_delete_preview_plugin_refusals()}</dt>
					<dd className="text-foreground font-medium">{formatNumber(impact.pluginRefusals)}</dd>
				</div>
			</dl>
			{impact.pluginRefusals > 0 && <p className="text-warning">{m.admin_users_delete_preview_plugin_refusal_warning()}</p>}
		</div>
	);
}
