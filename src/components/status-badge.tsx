import type { ComponentProps, ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";

export type Status = "idle" | "pending" | "running" | "completed" | "success" | "warning" | "error" | "cancelled";

const statusLabels: Record<Status, string> = {
	get idle() {
		return m.components_status_idle();
	},
	get pending() {
		return m.components_status_pending();
	},
	get running() {
		return m.components_status_running();
	},
	get completed() {
		return m.components_status_finished();
	},
	get success() {
		return m.components_status_finished();
	},
	get warning() {
		return m.components_status_warning();
	},
	get error() {
		return m.common_error();
	},
	get cancelled() {
		return m.components_status_cancelled();
	},
};

const statusVariant: Record<Status, ComponentProps<typeof Badge>["variant"]> = {
	idle: "outline",
	pending: "secondary",
	running: "info",
	completed: "success",
	success: "success",
	warning: "warning",
	error: "destructive",
	cancelled: "muted",
};

export function StatusBadge({
	status,
	label,
	icon,
	...props
}: ComponentProps<typeof Badge> & { status: Status; label?: string; icon?: ReactNode }) {
	return (
		<Badge {...props} variant={statusVariant[status]}>
			{icon}
			{label ?? statusLabels[status]}
		</Badge>
	);
}
