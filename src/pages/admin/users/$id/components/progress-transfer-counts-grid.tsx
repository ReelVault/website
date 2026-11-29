import type { ProgressTransferCounts } from "@/client/admin-progress-transfer-api";
import { m } from "@/paraglide/messages";

/** The counts are a server fact: preview and applied result share the same shape. */
export function ProgressTransferCountsGrid({ counts }: { counts: ProgressTransferCounts }) {
	const rows = [
		{ label: m.admin_users_transfer_count_progress_copied(), value: counts.progressCopied },
		{ label: m.admin_users_transfer_count_progress_updated(), value: counts.progressUpdated },
		{ label: m.admin_users_transfer_count_progress_skipped(), value: counts.progressSkipped },
		{ label: m.admin_users_transfer_count_history_copied(), value: counts.historyCopied },
		{ label: m.admin_users_transfer_count_history_updated(), value: counts.historyUpdated },
		{ label: m.admin_users_transfer_count_history_skipped(), value: counts.historySkipped },
		{ label: m.admin_users_transfer_count_source_progress_deleted(), value: counts.sourceProgressDeleted },
		{ label: m.admin_users_transfer_count_source_history_deleted(), value: counts.sourceHistoryDeleted },
	];

	return (
		<dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
			{rows.map((row) => (
				<div key={row.label} className="border-border/70 bg-muted/30 flex flex-col gap-0.5 rounded-lg border p-2.5">
					<dt className="text-muted-foreground text-xs">{row.label}</dt>
					<dd className="text-foreground font-mono text-sm font-semibold">{row.value}</dd>
				</div>
			))}
		</dl>
	);
}
