import { AlertTriangle, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useRef, useState } from "react";

import type { MaintenancePlanRow, MaintenancePlanSummary } from "@/client/hooks/use-admin-maintenance";
import { isConfirmationReady } from "@/client/hooks/use-admin-maintenance";
import { AsyncButton } from "@/components/async-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatFullDateTime } from "@/utils/format-utils";

const STATUS_TONE = {
	unchanged: "muted",
	changed: "primary",
	reset: "warning",
	invalid: "destructive",
	"secret-redacted": "warning",
} as const;

function statusLabel(status: MaintenancePlanRow["status"]): string {
	switch (status) {
		case "unchanged":
			return m.maintenance_status_unchanged();
		case "changed":
			return m.maintenance_status_changed();
		case "reset":
			return m.maintenance_status_reset();
		case "invalid":
			return m.maintenance_status_invalid();
		case "secret-redacted":
			return m.maintenance_status_secret_redacted();
		default:
			return status;
	}
}

export interface MaintenanceConfirmationProps {
	confirmToken: string | undefined;
	onApply: (confirmToken: string) => Promise<unknown>;
	disabled?: boolean;
	applyLabel?: string;
	className?: string;
	/** Off for flows whose server token is the whole confirmation (the updates flow); the typed phrase is on by default. */
	requireTypedPhrase?: boolean;
}

// Module scope keeps the try/finally out of the compiled component graph.
async function applyConfirmation(onApply: MaintenanceConfirmationProps["onApply"], token: string, settle: () => void): Promise<void> {
	try {
		await onApply(token);
	} finally {
		settle();
	}
}

/**
 * The apply gate shared by every destructive preview. Without a server-issued
 * token, or (when the phrase is required) without the exact typed phrase, the
 * apply button stays disabled.
 */
export function MaintenanceConfirmation({
	confirmToken,
	onApply,
	disabled = false,
	applyLabel,
	className,
	requireTypedPhrase = true,
}: MaintenanceConfirmationProps) {
	const phrase = m.maintenance_confirm_phrase();
	const [typed, setTyped] = useState("");
	const [pending, setPending] = useState(false);
	const ready = requireTypedPhrase ? isConfirmationReady(confirmToken, typed, phrase) : Boolean(confirmToken);

	const handleApply = () => {
		if (!ready || confirmToken === undefined || pending) return;
		setPending(true);
		detach(() =>
			applyConfirmation(onApply, confirmToken, () => {
				setPending(false);
				setTyped("");
			}),
		);
	};

	return (
		<div className={className}>
			{requireTypedPhrase && (
				<>
					<Label htmlFor="maintenance-confirm-phrase">{m.maintenance_confirm_label({ phrase })}</Label>
					<Input
						id="maintenance-confirm-phrase"
						value={typed}
						onChange={(event) => setTyped(event.target.value)}
						placeholder={m.maintenance_confirm_placeholder({ phrase })}
						autoComplete="off"
						disabled={pending || confirmToken === undefined}
						className="mt-1.5"
					/>
				</>
			)}
			{confirmToken === undefined && (
				<p className="text-destructive mt-1.5 flex items-center gap-1.5 text-xs" role="alert">
					<AlertTriangle className="size-3.5" aria-hidden="true" />
					{m.maintenance_confirm_token_missing()}
				</p>
			)}
			<AsyncButton
				type="button"
				className="mt-3"
				isPending={pending}
				pendingLabel={m.maintenance_preview_apply_pending()}
				disabled={!ready || disabled}
				onClick={handleApply}
			>
				<ShieldCheck className="size-4" aria-hidden="true" />
				{applyLabel ?? m.maintenance_confirm_apply()}
			</AsyncButton>
		</div>
	);
}

function PlanTable({ rows }: { rows: MaintenancePlanRow[] }) {
	if (rows.length === 0) {
		return <p className="text-muted-foreground text-sm">{m.maintenance_preview_no_rows()}</p>;
	}

	return (
		<div className="border-border/60 overflow-x-auto rounded-lg border">
			<Table caption={m.maintenance_preview_plan_caption()}>
				<TableHeader>
					<TableRow>
						<TableHead>{m.maintenance_preview_column_setting()}</TableHead>
						<TableHead>{m.maintenance_preview_column_before()}</TableHead>
						<TableHead>{m.maintenance_preview_column_after()}</TableHead>
						<TableHead>{m.maintenance_preview_column_status()}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((row) => (
						<TableRow key={row.key} className="align-top">
							<TableCell size="sm" tone="mono" className="whitespace-normal">
								<span className="block break-all">{row.key}</span>
								{row.group && <span className="text-muted-foreground block">{row.group}</span>}
								{row.restartRequired && <span className="text-warning block">{m.maintenance_preview_restart_required()}</span>}
								{row.notice && <span className="text-muted-foreground block break-all">{row.notice}</span>}
							</TableCell>
							<TableCell size="sm" tone="mono" className="max-w-48 break-all whitespace-normal">
								{row.before}
							</TableCell>
							<TableCell size="sm" tone="mono" className="max-w-48 break-all whitespace-normal">
								{row.after}
							</TableCell>
							<TableCell size="sm">
								<Badge variant={STATUS_TONE[row.status]}>{statusLabel(row.status)}</Badge>
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}

export interface ConfirmPreviewDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description?: ReactNode;
	rows?: MaintenancePlanRow[];
	summary?: MaintenancePlanSummary;
	facts?: Array<{ label: string; value: string }>;
	notice?: ReactNode;
	confirmToken: string | undefined;
	expiresAt?: string;
	applyLabel?: string;
	onApply: (confirmToken: string) => Promise<unknown>;
	requireTypedPhrase?: boolean;
}

/** Reusable read-only preview with an explicit apply gate: a typed phrase by default, the server token alone when opted out. */
export function ConfirmPreviewDialog({
	open,
	onOpenChange,
	title,
	description,
	rows,
	summary,
	facts,
	notice,
	confirmToken,
	expiresAt,
	applyLabel,
	onApply,
	requireTypedPhrase,
}: ConfirmPreviewDialogProps) {
	const hasOverview = summary !== undefined || (notice !== null && notice !== undefined) || (facts?.length ?? 0) > 0;
	// The apply gate keeps its own pending state; mirror it here so the dialog
	// cannot be dismissed (Escape, backdrop, X) while an apply is running —
	// the consumer would lose the preview the mutation is acting on.
	const [applyPending, setApplyPending] = useState(false);
	const applyRequestRef = useRef(0);
	const handleApply = (token: string) => {
		const requestId = applyRequestRef.current + 1;
		applyRequestRef.current = requestId;
		setApplyPending(true);

		// Ownership-guarded settle: a slower, superseded apply never clears the
		// pending state of the newer one. `finally` on the promise (not a
		// try/finally statement) also keeps React Compiler able to compile this.
		return onApply(token).finally(() => {
			if (applyRequestRef.current === requestId) setApplyPending(false);
		});
	};
	const handleOpenChange = (next: boolean) => {
		if (next || !applyPending) onOpenChange(next);
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent size="4xl">
				<DialogHeader className="gap-1.5">
					<DialogTitle>{title}</DialogTitle>
					{description && <DialogDescription>{description}</DialogDescription>}
				</DialogHeader>

				{hasOverview && (
					<div className="flex flex-col gap-2">
						{summary && (
							<div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
								<span>{m.maintenance_preview_changed_count({ count: summary.changed })}</span>
								<span>{m.maintenance_preview_invalid_count({ count: summary.invalid })}</span>
								{summary.restartRequired && <span className="text-warning">{m.maintenance_preview_restart_notice()}</span>}
							</div>
						)}
						{notice}
						{facts && facts.length > 0 && (
							<dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
								{facts.map((fact) => (
									<div key={fact.label} className="flex min-w-0 justify-between gap-2">
										<dt className="text-muted-foreground shrink-0">{fact.label}</dt>
										<dd className="min-w-0 font-medium break-all">{fact.value}</dd>
									</div>
								))}
							</dl>
						)}
					</div>
				)}

				{rows && <PlanTable rows={rows} />}

				{expiresAt && (
					<p className="text-muted-foreground text-xs">{m.maintenance_preview_expires({ date: formatFullDateTime(expiresAt) })}</p>
				)}

				<DialogFooter className="gap-3 border-t sm:justify-between">
					<Button type="button" variant="outline" disabled={applyPending} onClick={() => handleOpenChange(false)}>
						{m.common_cancel()}
					</Button>
					<MaintenanceConfirmation
						className="w-full sm:w-72"
						confirmToken={confirmToken}
						applyLabel={applyLabel}
						onApply={handleApply}
						requireTypedPhrase={requireTypedPhrase}
					/>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
