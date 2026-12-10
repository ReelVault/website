import type { MaintenanceAction } from "@reelvault/sdk/common";
import { X } from "lucide-react";
import { useState } from "react";
import { useMaintenanceProgress } from "@/client/hooks/use-admin-maintenance";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { m } from "@/paraglide/messages";

function maintenanceActionLabel(action: MaintenanceAction): string {
	switch (action) {
		case "settings-import":
			return m.maintenance_action_settings_import();
		case "settings-reset":
			return m.maintenance_action_settings_reset();
		case "database-restore":
			return m.maintenance_action_database_restore();
		case "update-install":
			return m.maintenance_action_update_install();
		case "update-install-all":
			return m.maintenance_action_update_install_all();
		case "update-rollback":
			return m.maintenance_action_update_rollback();
		default:
			return action;
	}
}

/** One bounded card for the live destructive operation; terminal states clear themselves. */
export default function MaintenanceProgressCard() {
	const status = useMaintenanceProgress();
	const [dismissed, setDismissed] = useState<string | null>(null);
	if (!status || dismissed === status.operationId) return null;

	return (
		<div
			role="status"
			aria-live="polite"
			className="border-border bg-popover/95 text-popover-foreground fixed right-4 bottom-4 z-(--z-toast) flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 rounded-lg border p-3 shadow-lg backdrop-blur"
		>
			<div className="flex items-center justify-between gap-2">
				<span className="text-sm font-medium">{m.maintenance_progress_title({ action: maintenanceActionLabel(status.action) })}</span>
				<Button
					type="button"
					variant="ghost"
					size="icon-xs"
					aria-label={m.maintenance_progress_dismiss()}
					onClick={() => setDismissed(status.operationId)}
				>
					<X className="size-3.5" aria-hidden="true" />
				</Button>
			</div>
			<p className="text-muted-foreground line-clamp-2 text-xs">
				{status.stage}
				{status.message ? ` — ${status.message}` : ""}
			</p>
			{status.percent !== undefined && <Progress value={status.percent} />}
			{(status.completed || status.failed) && (
				<p className={status.failed ? "text-destructive text-xs" : "text-success text-xs"}>
					{status.failed ? m.maintenance_progress_failed() : m.maintenance_progress_completed()}
				</p>
			)}
		</div>
	);
}
