import type { TaskTrigger, WorkerSummary } from "@reelvault/sdk";
import { Clock, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { AdminInfoPanel, AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { TaskTriggerForm } from "./triggers/task-trigger-form";
import { TaskTriggerItem } from "./triggers/task-trigger-item";
import { getScheduledTaskMeta } from "./worker-utils";

interface TaskTriggersPanelProps {
	task: WorkerSummary | null;
	onClose: () => void;
	onSave: (taskId: string, triggers: TaskTrigger[]) => Promise<unknown>;
	isSaving?: boolean;
}

/** Inline trigger editor: no modal, changes are saved or cancelled inside the panel. */
export function TaskTriggersPanel({ task, onClose, onSave, isSaving }: TaskTriggersPanelProps) {
	const [triggers, setTriggers] = useState<TaskTrigger[]>([]);
	const [isAdding, setIsAdding] = useState(false);

	// Re-seed on another task only: polling hands in a new task object for the same
	// task, which must not discard the edits in progress.
	const [syncedTaskId, setSyncedTaskId] = useState<string | undefined>();
	if (task?.id !== syncedTaskId) {
		setSyncedTaskId(task?.id);
		if (task) {
			setTriggers([...task.triggers]);
			setIsAdding(false);
		}
	}

	if (!task) return null;

	const handleDeleteTrigger = (triggerId: string) => {
		setTriggers((previous) => previous.filter((trigger) => trigger.id !== triggerId));
	};

	const handleAddTrigger = (trigger: TaskTrigger) => {
		setTriggers((previous) => [...previous, trigger]);
		setIsAdding(false);
	};

	const handleSaveAll = () => {
		detach(async () => {
			await onSave(task.id, triggers);
			onClose();
		});
	};

	const taskMeta = getScheduledTaskMeta(task.id);
	const taskTitle = taskMeta.title !== task.id ? taskMeta.title : task.name || task.id;
	const taskDescription = taskMeta.description || task.description;

	return (
		<AdminInfoPanel key={task.id} title={taskTitle} description={taskDescription} defaultOpen>
			<div className="flex flex-col gap-4">
				<div className="border-border/40 flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
					<div>
						<h4 className="text-foreground text-xs font-semibold">{m.admin_worker_configured_rules({ triggersCount: triggers.length })}</h4>
						<p className="text-muted-foreground text-xs">{m.admin_worker_triggers_description()}</p>
					</div>
					{!isAdding && (
						<Button type="button" size="sm" variant="outline" onClick={() => setIsAdding(true)}>
							<Plus className="size-3.5" />
							{m.admin_workers_add_trigger()}
						</Button>
					)}
				</div>

				{isAdding && <TaskTriggerForm onAdd={handleAddTrigger} onCancel={() => setIsAdding(false)} />}

				<div className="flex max-h-75 flex-col gap-2 overflow-y-auto pr-1">
					{triggers.length === 0 ? (
						<div className="border-border/70 bg-card/30 flex flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center">
							<div className="bg-muted/60 text-muted-foreground mb-2 flex size-9 items-center justify-center rounded-full">
								<Clock className="size-4.5" />
							</div>
							<p className="text-foreground text-xs font-medium">{m.admin_workers_no_triggers()}</p>
							<p className="text-muted-foreground mt-0.5 max-w-xs text-xs">{m.admin_workers_no_triggers_desc()}</p>
							{!isAdding && (
								<Button type="button" size="sm" variant="outline" onClick={() => setIsAdding(true)} className="mt-3">
									<Plus className="size-3" />
									{m.admin_workers_add_first_trigger()}
								</Button>
							)}
						</div>
					) : (
						triggers.map((trigger) => <TaskTriggerItem key={trigger.id} trigger={trigger} onDelete={handleDeleteTrigger} />)
					)}
				</div>

				<AdminStickyActions>
					<Button type="button" variant="ghost" onClick={onClose} disabled={isSaving} size="sm">
						{m.common_cancel()}
					</Button>
					<Button type="button" onClick={handleSaveAll} disabled={isSaving} size="sm">
						{isSaving ? m.common_saving_dots() : m.admin_workers_save_schedule()}
					</Button>
				</AdminStickyActions>
			</div>
		</AdminInfoPanel>
	);
}
