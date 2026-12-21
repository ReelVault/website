import { Braces, PauseCircle, Play, PlayCircle, Settings2, Square } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { m } from "@/paraglide/messages";

export type WorkerRunParams = string | { workerId: string; data?: unknown };

interface ScheduledTaskActionsProps {
	taskId: string;
	taskName: string;
	isRunning: boolean;
	isQueued: boolean;
	isBusy: boolean;
	onConfigureTriggers: (taskId: string) => void;
	onRunTask: (params: WorkerRunParams) => void;
	onCancelTask: (taskId: string) => void;
	scheduleEnabled: boolean;
	onToggleSchedule: (taskId: string, enabled: boolean) => void;
}

export function ScheduledTaskActions({
	taskId,
	taskName,
	isRunning,
	isQueued,
	isBusy,
	onConfigureTriggers,
	onRunTask,
	onCancelTask,
	scheduleEnabled,
	onToggleSchedule,
}: ScheduledTaskActionsProps) {
	const [isPayloadOpen, setIsPayloadOpen] = useState(false);
	const [payloadDraft, setPayloadDraft] = useState("");
	const [isPayloadInvalid, setIsPayloadInvalid] = useState(false);
	const payloadInputId = `scheduled-task-payload-${taskId}`;
	const payloadErrorId = `scheduled-task-payload-error-${taskId}`;

	const runWithPayload = () => {
		const trimmed = payloadDraft.trim();
		if (trimmed === "") {
			onRunTask(taskId);
			setIsPayloadOpen(false);

			return;
		}

		try {
			const data: unknown = JSON.parse(trimmed);
			onRunTask({ workerId: taskId, data });
			setIsPayloadOpen(false);
			setPayloadDraft("");
			setIsPayloadInvalid(false);
		} catch {
			setIsPayloadInvalid(true);
		}
	};

	return (
		<div className="flex min-w-0 flex-col gap-3">
			<div className="flex shrink-0 flex-wrap items-center justify-end gap-2 pt-2 sm:pt-0">
				{/* Pausing stops automatic runs only; manual runs and the queue stay available. */}
				<Button
					tone="muted"
					type="button"
					variant="outline"
					size="sm"
					disabled={isBusy}
					aria-label={scheduleEnabled ? m.admin_workers_pause_named({ task: taskName }) : m.admin_workers_resume_named({ task: taskName })}
					onClick={() => onToggleSchedule(taskId, !scheduleEnabled)}
				>
					{scheduleEnabled ? <PauseCircle className="size-3.5" /> : <PlayCircle className="size-3.5" />}
					<span>{scheduleEnabled ? m.admin_workers_pause_word() : m.admin_workers_resume_word()}</span>
				</Button>
				<Button
					tone="muted"
					type="button"
					variant="outline"
					size="sm"
					onClick={() => onConfigureTriggers(taskId)}
					title={m.admin_workers_edit_trigger_schedule()}
					aria-label={m.admin_workers_schedule_named({ task: taskName })}
				>
					<Settings2 className="size-3.5" />
					<span>{m.admin_workers_schedule_word()}</span>
				</Button>

				{isRunning || isQueued ? (
					<Button
						type="button"
						variant="destructive"
						size="sm"
						disabled={isBusy}
						aria-label={m.admin_workers_stop_named({ task: taskName })}
						onClick={() => onCancelTask(taskId)}
					>
						<Square className="size-3.5 fill-current" />
						<span>{m.admin_workers_stop_word()}</span>
					</Button>
				) : (
					<>
						<Button
							tone="muted"
							type="button"
							variant="outline"
							size="icon-sm"
							disabled={isBusy}
							onClick={() => setIsPayloadOpen(true)}
							className="w-8.5"
							title={m.admin_workers_run_with_payload()}
							aria-label={m.admin_workers_run_with_payload_named({ task: taskName })}
						>
							<Braces className="size-3.5" />
						</Button>
						<Button
							type="button"
							variant="default"
							size="sm"
							disabled={isBusy}
							aria-label={m.admin_workers_run_named({ task: taskName })}
							onClick={() => onRunTask(taskId)}
						>
							<Play className="size-3.5 fill-current" />
							<span>{m.admin_workers_run_word()}</span>
						</Button>
					</>
				)}

				{isPayloadOpen && (
					<Card variant="muted" padding="compact" className="gap-3">
						<div className="flex flex-col gap-1">
							<p className="text-sm font-semibold">{m.admin_workers_run_payload_title({ task: taskName })}</p>
							<p className="text-muted-foreground text-xs">{m.admin_workers_run_payload_description()}</p>
						</div>
						<Textarea
							id={payloadInputId}
							value={payloadDraft}
							onChange={(event) => {
								setPayloadDraft(event.target.value);
								setIsPayloadInvalid(false);
							}}
							placeholder={m.admin_workers_run_payload_placeholder()}
							aria-label={m.admin_workers_run_payload_title({ task: taskName })}
							aria-invalid={isPayloadInvalid}
							aria-describedby={isPayloadInvalid ? payloadErrorId : undefined}
							className="min-h-28"
						/>
						{isPayloadInvalid && (
							<p id={payloadErrorId} role="alert" className="text-destructive text-xs">
								{m.admin_workers_run_payload_invalid()}
							</p>
						)}
						<div className="flex justify-end gap-2">
							<Button type="button" variant="outline" onClick={() => setIsPayloadOpen(false)}>
								{m.common_cancel()}
							</Button>
							<Button type="button" aria-label={m.admin_workers_run_named({ task: taskName })} onClick={runWithPayload}>
								<Play className="size-3.5 fill-current" />
								{m.admin_workers_run_word()}
							</Button>
						</div>
					</Card>
				)}
			</div>
		</div>
	);
}
