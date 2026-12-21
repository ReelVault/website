import type { LibraryPathHealth } from "@reelvault/sdk";
import { cn } from "cn";
import { AlertTriangle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

/** A compact per-path marker. Healthy paths stay unmarked so only problems need attention. */
export function LibraryPathHealthBadge({ health, className }: { health: LibraryPathHealth; className?: string }) {
	if (!health.exists) {
		return (
			<Badge variant="destructive" size="sm" className={className}>
				{m.admin_libraries_health_missing()}
			</Badge>
		);
	}

	if (health.watchStatus === "unwatchable") {
		return (
			<Badge variant="warning-outline" size="sm" className={className}>
				{m.admin_libraries_health_unwatchable_short()}
			</Badge>
		);
	}

	return null;
}

/** Count plus a one-line explanation; the optional button reveals the full path-health panel. */
export function LibraryHealthNotice({
	count,
	onOpenDetails,
	className,
}: {
	count: number;
	onOpenDetails?: () => void;
	className?: string;
}) {
	if (count <= 0) return null;

	return (
		<div className={cn("border-warning/30 bg-warning/5 flex flex-col items-start gap-2 rounded-lg border p-3", className)}>
			<div className="flex flex-wrap items-center gap-2">
				<AlertTriangle className="text-warning size-4 shrink-0" aria-hidden="true" />
				<span className="text-warning text-xs font-semibold">{m.admin_libraries_health_invalid_count({ count })}</span>
				{onOpenDetails !== undefined && (
					<Button type="button" variant="warning" size="sm" onClick={onOpenDetails}>
						{m.admin_libraries_health_details()}
					</Button>
				)}
			</div>
			<p className="text-muted-foreground text-xs leading-relaxed">{m.admin_libraries_health_hint()}</p>
		</div>
	);
}
