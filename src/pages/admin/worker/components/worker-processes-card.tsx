import type { AdminProcessPurpose } from "@reelvault/sdk";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { useAdminProcesses } from "@/client/hooks/use-admin-processes";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { toSorted } from "@/utils/compat";

import { formatMsDuration } from "./worker-utils";

const PURPOSES: AdminProcessPurpose[] = ["streaming", "background", "probe", "diagnostic"];

const PURPOSE_LABELS: Record<AdminProcessPurpose, string> = {
	streaming: m.admin_processes_purpose_streaming(),
	background: m.admin_processes_purpose_background(),
	probe: m.admin_processes_purpose_probe(),
	diagnostic: m.admin_processes_purpose_diagnostic(),
};

const PURPOSE_BADGE_VARIANT: Record<AdminProcessPurpose, BadgeVariant> = {
	streaming: "primary",
	background: "secondary",
	probe: "info",
	diagnostic: "warning",
};

/**
 * Live view of every child process the server has spawned (ffmpeg streaming and
 * background jobs, ffprobe probes, capability diagnostics) — data from
 * GET /admin/system/processes, polled while the tab is open.
 */
export function WorkerProcessesCard({ autoRefresh }: { autoRefresh: boolean }) {
	const [expanded, setExpanded] = useState(false);
	const { data, isLoading, isError } = useAdminProcesses(autoRefresh);
	const processesListId = "worker-processes-list";

	const counts = data?.counts;
	const processes = toSorted(data?.processes ?? [], (a, b) => b.runtimeMs - a.runtimeMs);

	return (
		<AdminSection
			title={m.admin_processes_title()}
			badge={
				counts && (
					<Badge variant="secondary" font="mono" size="count">
						{counts.total}
					</Badge>
				)
			}
			actions={
				counts &&
				counts.total > 0 && (
					<Button
						tone="muted"
						type="button"
						variant="outline"
						size="icon-sm"
						onClick={() => setExpanded((v) => !v)}
						title={m.admin_processes_title()}
						aria-label={expanded ? m.admin_worker_collapse_details() : m.admin_worker_expand_details()}
						aria-expanded={expanded}
						aria-controls={expanded ? processesListId : undefined}
					>
						<ChevronDown className={`size-4 transition-transform ${expanded ? "" : "-rotate-90"}`} />
					</Button>
				)
			}
		>
			<div className="flex flex-col gap-3">
				{isLoading && <Skeleton className="h-9 w-full" />}
				{isError && <p className="text-destructive text-xs">{m.admin_worker_scheduled_fetch_error()}</p>}

				{counts && (
					<div className="flex flex-wrap gap-1.5">
						{PURPOSES.map((purpose) => (
							<Badge key={purpose} variant={PURPOSE_BADGE_VARIANT[purpose]}>
								{PURPOSE_LABELS[purpose]}
								<span className="font-mono">{counts[purpose]}</span>
							</Badge>
						))}
					</div>
				)}

				{counts && counts.total === 0 && <p className="text-muted-foreground text-xs">{m.admin_processes_empty()}</p>}

				{expanded && processes.length > 0 && (
					<div id={processesListId} className="divide-border/40 flex flex-col divide-y">
						{processes.map((proc) => (
							<div
								key={`${proc.purpose}-${proc.pid ?? "no-pid"}-${proc.startedAt}`}
								className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
							>
								<div className="flex min-w-0 items-center gap-2">
									<Badge variant={PURPOSE_BADGE_VARIANT[proc.purpose]}>{PURPOSE_LABELS[proc.purpose]}</Badge>
									{proc.label && <span className="text-muted-foreground truncate text-xs">{proc.label}</span>}
								</div>
								<div className="text-muted-foreground flex shrink-0 items-center gap-3 font-mono text-xs">
									{proc.pid != null && <span>{m.admin_processes_pid({ pid: proc.pid })}</span>}
									<span>{formatMsDuration(proc.runtimeMs)}</span>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		</AdminSection>
	);
}
