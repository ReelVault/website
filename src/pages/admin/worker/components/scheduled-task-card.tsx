import type { WorkerCategory, WorkerOperation, WorkerSummary } from "@reelvault/sdk";
import { cn } from "cn";
import {
	Activity,
	AlertCircle,
	CheckCircle2,
	Clock,
	FolderSync,
	HardDriveDownload,
	Puzzle,
	RotateCw,
	Trash2,
	Volume2,
	Wrench,
} from "lucide-react";
import { createElement, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { m } from "@/paraglide/messages";
import { formatDateTime, formatTimeAgo } from "@/utils/format-utils";

import { ScheduledTaskActions, type WorkerRunParams } from "./scheduled-task-actions";
import { ScheduledTaskTriggersLine } from "./scheduled-task-triggers-line";
import { WorkerCard } from "./worker-card";
import { formatMsDuration, getScheduledTaskMeta } from "./worker-utils";

function lastExecutionIcon(status: string): ReactNode {
	if (status === "failed") return <AlertCircle className="text-destructive size-3.5" />;

	if (status === "completed") return <CheckCircle2 className="text-success size-3.5" />;

	return <Clock className="text-muted-foreground size-3.5" />;
}

function getTaskIcon(id: string, category: WorkerCategory) {
	if (id.includes("scan")) return FolderSync;

	if (id.includes("refresh")) return RotateCw;

	if (id.includes("error") || id.includes("check")) return Wrench;

	if (id.includes("loudness") || id.includes("audio")) return Volume2;

	if (id.includes("clean") || id.includes("trash")) return Trash2;

	if (id.includes("offline") || id.includes("sync")) return HardDriveDownload;

	if (category === "plugins") return Puzzle;

	return Activity;
}

function TaskHeaderInfo({
	task,
	taskTitle,
	taskDescription,
	icon,
	isRunning,
	isQueued,
	onConfigureTriggers,
}: {
	task: WorkerSummary;
	taskTitle: string;
	taskDescription: string | undefined;
	icon: ReactNode;
	isRunning: boolean;
	isQueued: boolean;
	onConfigureTriggers: (taskId: string) => void;
}) {
	return (
		<div className="flex min-w-0 flex-1 items-start gap-3.5">
			<div
				className={cn(
					"flex size-10 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-colors",
					isRunning
						? "border-primary/40 bg-primary/10 text-primary animate-pulse"
						: "border-border/60 bg-muted/40 text-muted-foreground group-hover:border-border group-hover:text-foreground",
				)}
			>
				{icon}
			</div>

			<div className="flex min-w-0 flex-1 flex-col gap-1.5">
				<div className="flex flex-wrap items-center gap-2">
					<h4 className="text-foreground text-sm font-semibold tracking-tight">{taskTitle}</h4>
					<Badge tone="muted" variant="outline" font="mono" size="count">
						{task.id}
					</Badge>
					{isRunning && (
						<Badge variant="default" size="sm">
							<span className="size-1.5 animate-ping rounded-full bg-white" /> {m.admin_worker_running_badge()}
						</Badge>
					)}
					{!task.scheduleEnabled && (
						<Badge variant="secondary" size="sm">
							{m.admin_workers_schedule_paused()}
						</Badge>
					)}
					{isQueued && (
						<Badge variant="secondary" size="sm">
							{m.admin_workers_queued()}
						</Badge>
					)}
				</div>

				<p className="text-muted-foreground line-clamp-1 text-xs leading-relaxed">{taskDescription}</p>

				{!isRunning && (
					<div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5 text-xs">
						{task.lastExecution ? (
							<div className="flex flex-col gap-0.5">
								<div className="flex items-center gap-1.5">
									{lastExecutionIcon(task.lastExecution.status)}
									<span>
										{m.admin_workers_last_run({ time: formatTimeAgo(task.lastExecution.startedAt) })}
										{task.lastExecution.durationMs !== undefined && (
											<span className="text-muted-foreground/70">
												{m.admin_workers_last_run_duration({ duration: formatMsDuration(task.lastExecution.durationMs) })}
											</span>
										)}
									</span>
								</div>
								{task.lastExecution.error && (
									<span className="text-destructive max-w-md truncate font-mono text-xs" title={task.lastExecution.error}>
										{task.lastExecution.error}
									</span>
								)}
							</div>
						) : (
							<span className="text-muted-foreground/80 text-xs italic">{m.admin_workers_never_run()}</span>
						)}

						<ScheduledTaskTriggersLine taskId={task.id} triggers={task.triggers} onConfigureTriggers={onConfigureTriggers} />
						{task.nextRunAt && (
							<span className="text-primary text-xs">{m.admin_workers_next_run({ time: formatDateTime(task.nextRunAt) })}</span>
						)}
					</div>
				)}
			</div>
		</div>
	);
}

function TaskProgress({ progress }: { progress: number }) {
	return (
		<div className="border-border/40 mt-3 flex flex-col gap-1.5 border-t pt-2.5">
			<div className="flex items-center justify-between font-mono text-xs">
				<span className="text-primary flex items-center gap-1.5 font-medium">
					<span className="bg-primary size-1.5 animate-ping rounded-full" />
					{m.admin_workers_running_ellipsis()}
				</span>
				<span className="text-foreground font-semibold">{m.common_percent_value({ value: Math.round(progress) })}</span>
			</div>
			<Progress value={progress} className="w-full" />
		</div>
	);
}

interface ScheduledTaskCardProps {
	task: WorkerSummary;
	matchingOp?: WorkerOperation;
	runningTaskId?: string;
	cancellingTaskId?: string;
	onRunTask: (params: WorkerRunParams) => void;
	onCancelTask: (taskId: string) => void;
	onToggleSchedule: (taskId: string, enabled: boolean) => void;
	onConfigureTriggers: (taskId: string) => void;
}

export function ScheduledTaskCard({
	task,
	matchingOp,
	runningTaskId,
	cancellingTaskId,
	onRunTask,
	onCancelTask,
	onToggleSchedule,
	onConfigureTriggers,
}: ScheduledTaskCardProps) {
	const metaInfo = getScheduledTaskMeta(task.id);
	const taskTitle = metaInfo.title !== task.id ? metaInfo.title : task.name || task.id;
	const taskDescription = task.description ?? metaInfo.description;
	const icon = createElement(getTaskIcon(task.id, task.category), { className: "size-5" });
	const isRunning = task.stats.active > 0;
	const isQueued = task.stats.waiting > 0 && !isRunning;
	const isBusy = runningTaskId === task.id || cancellingTaskId === task.id;
	const progress = matchingOp?.progressPercent ?? 0;

	return (
		<WorkerCard active={isRunning}>
			<div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
				<TaskHeaderInfo
					task={task}
					taskTitle={taskTitle}
					taskDescription={taskDescription}
					icon={icon}
					isRunning={isRunning}
					isQueued={isQueued}
					onConfigureTriggers={onConfigureTriggers}
				/>

				<ScheduledTaskActions
					taskId={task.id}
					taskName={taskTitle}
					isRunning={isRunning}
					isQueued={isQueued}
					isBusy={isBusy}
					onConfigureTriggers={onConfigureTriggers}
					onRunTask={onRunTask}
					onCancelTask={onCancelTask}
					scheduleEnabled={task.scheduleEnabled}
					onToggleSchedule={onToggleSchedule}
				/>
			</div>

			{isRunning && <TaskProgress progress={progress} />}
		</WorkerCard>
	);
}
