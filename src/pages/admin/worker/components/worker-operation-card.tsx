import type { WorkerOperation } from "@reelvault/sdk";
import { cn } from "cn";
import { Activity, AlertCircle, CheckCircle2, Layers, ListTree, Play, Sparkles, Square, Volume2, Wrench } from "lucide-react";
import { createElement } from "react";

import { ConfirmAction } from "@/components/confirm-action";
import { CopyIcon } from "@/components/copy-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";

import { WorkerCard } from "./worker-card";
import { formatDate, formatMsDuration, getWorkerMeta, getWorkerStatusLabels } from "./worker-utils";

function OperationStatusBadge({ operation }: { operation: WorkerOperation }) {
	const isRunning = operation.status === "running";
	const isCompleted = operation.status === "completed";
	const isFailed = operation.status === "failed";

	if (isRunning) {
		return (
			<Badge variant="default" size="sm">
				<span className="size-1.5 animate-ping rounded-full bg-white" /> {m.admin_worker_running_badge()}
			</Badge>
		);
	}

	if (operation.status === "pending") {
		return (
			<Badge variant="warning" size="sm">
				{m.admin_workers_queued()}
			</Badge>
		);
	}

	if (isCompleted) {
		return (
			<Badge variant="success" size="sm">
				<CheckCircle2 className="size-3" /> {m.admin_worker_finished_word()}
			</Badge>
		);
	}

	if (isFailed) {
		return (
			<Badge variant="destructive" size="sm">
				<AlertCircle className="size-3" /> {m.common_error()}
			</Badge>
		);
	}

	return (
		<Badge variant="secondary" size="sm">
			{getWorkerStatusLabels()[operation.status]}
		</Badge>
	);
}

function OperationCounters({ operation }: { operation: WorkerOperation }) {
	return (
		<div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 font-mono text-xs">
			<span>{m.admin_worker_total_jobs({ totalItems: operation.totalItems })}</span>
			<span>{m.admin_worker_completed_count({ completedItems: operation.completedItems })}</span>
			{operation.pendingItems > 0 && <span>{m.admin_worker_pending_count({ count: operation.pendingItems })}</span>}
			{operation.runningItems > 0 && <span>{m.admin_worker_running_count({ count: operation.runningItems })}</span>}
			{operation.cancelledItems > 0 && <span>{m.admin_worker_cancelled_count({ count: operation.cancelledItems })}</span>}
			{operation.failedItems > 0 && (
				<span className="text-destructive font-semibold">{m.admin_worker_errors_count({ failedItems: operation.failedItems })}</span>
			)}
			{operation.etaMs !== null && operation.etaMs > 0 && (
				<span className="text-primary font-medium">{m.admin_worker_eta_value({ eta: formatMsDuration(operation.etaMs) })}</span>
			)}
			<span>{m.admin_worker_created_at({ date: formatDate(operation.createdAt) })}</span>
			{operation.startedAt && <span>{m.admin_worker_started_at({ date: formatDate(operation.startedAt) })}</span>}
			{operation.completedAt && <span>{m.admin_worker_finished_at({ completedAt: formatDate(operation.completedAt) })}</span>}
		</div>
	);
}

interface OperationControlsProps {
	operation: WorkerOperation;
	isActive: boolean;
	isResumable: boolean;
	cancelling: boolean;
	resuming?: boolean | undefined;
	resumeOperation?: (operationId: string) => Promise<unknown>;
	onInspect: (operation: WorkerOperation) => void;
	onCancel: (operationId: string) => Promise<unknown>;
}

function OperationControls({
	operation,
	isActive,
	isResumable,
	cancelling,
	resuming,
	resumeOperation,
	onInspect,
	onCancel,
}: OperationControlsProps) {
	return (
		<div className="flex shrink-0 items-center justify-end gap-2 pt-2 sm:pt-0">
			<Button tone="muted" type="button" variant="outline" size="sm" onClick={() => onInspect(operation)}>
				<ListTree className="size-3.5" />
				<span>{m.admin_worker_show_items()}</span>
			</Button>

			{isResumable && (
				<Button
					type="button"
					variant="primary-outline"
					size="sm"
					disabled={resuming}
					onClick={() => {
						if (resumeOperation) detach(() => resumeOperation(operation.id));
					}}
				>
					<Play className="size-3.5 fill-current" />
					<span>{resuming ? m.admin_workers_resuming_ellipsis() : m.admin_workers_resume_word()}</span>
				</Button>
			)}

			{isActive && (
				<ConfirmAction
					trigger={
						<Button type="button" variant="destructive" size="sm" disabled={cancelling}>
							<Square className="size-3.5 fill-current" />
							<span>{cancelling ? m.admin_workers_cancelling_ellipsis() : m.admin_workers_stop_word()}</span>
						</Button>
					}
					title={m.admin_worker_stop_confirm()}
					description={m.admin_worker_abort_all_notice()}
					confirmLabel={m.admin_worker_stop_operation()}
					onConfirm={() => onCancel(operation.id)}
				/>
			)}
		</div>
	);
}

interface WorkerOperationCardProps {
	operation: WorkerOperation;
	cancelling: boolean;
	resuming?: boolean | undefined;
	resumeOperation?: (operationId: string) => Promise<unknown>;
	onInspect: (operation: WorkerOperation) => void;
	onCancel: (operationId: string) => Promise<unknown>;
}

function getOperationIcon(type: string) {
	if (type.includes("scan") || type.includes("ingest") || type.includes("analysis")) return Layers;

	if (type.includes("image")) return Sparkles;

	if (type.includes("loudness") || type.includes("audio")) return Volume2;

	if (type.includes("error") || type.includes("check")) return Wrench;

	return Activity;
}

function OperationIcon({ type, className }: { type: string; className?: string }) {
	return createElement(getOperationIcon(type), { className });
}

export function WorkerOperationCard({ operation, cancelling, resuming, resumeOperation, onInspect, onCancel }: WorkerOperationCardProps) {
	const { hasCopied, copy } = useCopyToClipboard();
	const isActive = operation.status === "pending" || operation.status === "running";
	const isResumable = operation.status === "cancelled" && operation.cancelledItems > 0 && Boolean(resumeOperation);
	const isRunning = operation.status === "running";
	const isFailed = operation.status === "failed";
	const isCompleted = operation.status === "completed";
	const progress = operation.progressPercent ?? (isCompleted ? 100 : 0);
	const meta = getWorkerMeta(operation.type);

	return (
		<WorkerCard active={isRunning}>
			<div className="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:justify-between">
				<div className="flex min-w-0 flex-1 items-start gap-3.5">
					<div
						className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-colors", {
							"border-primary/40 bg-primary/10 text-primary animate-pulse": isRunning,
							"border-success/30 bg-success/10 text-success": isCompleted,
							"border-destructive/30 bg-destructive/10 text-destructive": isFailed,
							"border-border/60 bg-muted/40 text-muted-foreground group-hover:text-foreground": !(isRunning || isCompleted || isFailed),
						})}
					>
						<OperationIcon type={operation.type} className="size-5" />
					</div>

					<div className="flex min-w-0 flex-1 flex-col gap-1.5">
						<div className="flex flex-wrap items-center gap-2">
							<h4 className="text-foreground text-sm font-semibold tracking-tight">{meta.title}</h4>
							<span className="border-border/40 bg-muted/40 text-muted-foreground rounded border px-1.5 py-0.5 font-mono text-xs">
								{operation.type}
							</span>
							<Badge tone="muted" variant="outline" font="mono" size="sm">
								<span>{m.common_truncated_id({ id: operation.id.slice(0, 8) })}</span>
								<button
									type="button"
									onClick={() => detach(() => copy(operation.id, m.admin_worker_operation_id_word()))}
									className="text-muted-foreground hover:text-foreground"
									title={m.admin_worker_copy_operation_id()}
									aria-label={m.admin_worker_copy_operation_id()}
								>
									<CopyIcon copied={hasCopied} className="size-2.5" copiedClassName="text-primary" />
								</button>
							</Badge>

							<OperationStatusBadge operation={operation} />

							{operation.cancelRequested && (
								<Badge variant="warning-outline" size="sm">
									{m.admin_worker_cancel_requested()}
								</Badge>
							)}
						</div>

						{isActive && (
							<div className="flex flex-col gap-1.5 pt-1">
								<div className="flex items-center justify-between font-mono text-xs">
									<span className="text-primary flex items-center gap-1.5 font-medium">
										<span className="bg-primary size-1.5 animate-ping rounded-full" />
										{m.admin_worker_progress_line({ completed: operation.completedItems, total: operation.totalItems })}
									</span>
									<span className="text-foreground font-semibold">{m.common_percent_value({ value: Math.round(progress) })}</span>
								</div>
								<Progress value={Math.min(100, Math.max(0, progress))} className="w-full" />
							</div>
						)}

						<OperationCounters operation={operation} />

						{operation.error && (
							<div className="border-destructive/30 bg-destructive/10 text-destructive mt-2 flex items-start gap-2 rounded-lg border p-2.5 text-xs">
								<AlertCircle className="mt-0.5 size-4 shrink-0" />
								<p className="font-mono leading-relaxed break-all">{operation.error}</p>
							</div>
						)}
					</div>
				</div>

				<OperationControls
					operation={operation}
					isActive={isActive}
					isResumable={isResumable}
					cancelling={cancelling}
					resuming={resuming}
					resumeOperation={resumeOperation}
					onInspect={onInspect}
					onCancel={onCancel}
				/>
			</div>
		</WorkerCard>
	);
}
