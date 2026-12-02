import { Link } from "@tanstack/react-router";
import { ArrowUpRight, CheckCircle2, Clock, RefreshCw, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { useAdminJobs } from "@/client/hooks/use-admin-jobs";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SkeletonList } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { getWorkerMeta, labels } from "@/pages/admin/worker/components/worker-utils";
import { m } from "@/paraglide/messages";

export function DashboardWorkerQueue() {
	const { operations, operationsQuery } = useAdminJobs(undefined, 8, true);

	let queueContent: ReactNode;
	if (operationsQuery.isLoading) {
		queueContent = <SkeletonList count={3} itemClassName="h-14" className="flex flex-col gap-3" />;
	} else if (operationsQuery.isError) {
		queueContent = <AppErrorState error={operationsQuery.error} onRetry={() => detach(operationsQuery.refetch())} />;
	} else if (operations.length === 0) {
		queueContent = (
			<AppEmptyState
				icon={CheckCircle2}
				title={m.admin_dashboard_all_jobs_done()}
				description={m.admin_dashboard_queue_empty()}
				className="min-h-0 border-0 py-10"
			/>
		);
	} else {
		queueContent = (
			<div className="flex flex-col gap-3">
				{operations.slice(0, 5).map((op) => {
					const isProcessing = op.status === "running" || op.status === "pending";
					const isCompleted = op.status === "completed";
					const isFailed = op.status === "failed";
					const progress = op.progressPercent ?? 0;
					let statusIcon: ReactNode;
					if (isProcessing) {
						statusIcon = <RefreshCw className="text-primary size-3.5 animate-spin" />;
					} else if (isCompleted) {
						statusIcon = <CheckCircle2 className="text-success size-3.5" />;
					} else if (isFailed) {
						statusIcon = <XCircle className="text-destructive size-3.5" />;
					} else {
						statusIcon = <Clock className="text-muted-foreground size-3.5" />;
					}

					return (
						<Card key={op.id} variant="subtle" padding="dense" className="gap-2">
							<div className="flex items-center justify-between text-xs">
								<div className="flex min-w-0 items-center gap-2">
									{statusIcon}
									<span className="text-foreground truncate font-semibold">{getWorkerMeta(op.type).title}</span>
								</div>
								<StatusBadge status={op.status === "failed" ? "error" : op.status} label={labels[op.status]} />
							</div>
							{op.totalItems > 0 && (
								<div className="flex flex-col gap-1 text-xs">
									<Progress value={Math.min(100, Math.max(0, progress))} />
									<div className="text-muted-foreground flex justify-between text-xs">
										<span>{m.admin_dashboard_job_progress_ratio({ completed: op.completedItems, total: op.totalItems })}</span>
										<span>{m.common_percent_value({ value: Math.round(progress) })}</span>
									</div>
								</div>
							)}
						</Card>
					);
				})}
			</div>
		);
	}

	return (
		<AdminSection
			title={m.admin_dashboard_job_queue()}
			description={m.admin_dashboard_metadata_processing_description()}
			actions={
				<Button variant="ghost" size="sm" nativeButton={false} render={<Link to="/admin/worker" />}>
					{m.admin_dashboard_jobs_panel()}
					<ArrowUpRight className="size-3.5" />
				</Button>
			}
			className="lg:col-span-1"
		>
			{queueContent}
		</AdminSection>
	);
}
