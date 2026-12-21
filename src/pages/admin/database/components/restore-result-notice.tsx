import { CheckCircle2, XCircle } from "lucide-react";

import type { AdminRestoreResultNotice } from "@/client/local-api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { formatFullDateTime, formatNumber } from "@/utils/format-utils";

interface RestoreResultNoticeProps {
	notice: AdminRestoreResultNotice;
	isAcknowledging: boolean;
	onAcknowledge: () => void;
}

/** One-time terminal outcome of the last database restore after the server came back. */
export function RestoreResultNotice({ notice, isAcknowledging, onAcknowledge }: RestoreResultNoticeProps) {
	const failed = notice.outcome === "failed";

	return (
		<Alert variant={failed ? "destructive" : "default"} className={failed ? undefined : "border-success/40"}>
			{failed ? (
				<XCircle className="text-destructive mt-0.5 size-4 shrink-0" aria-hidden="true" />
			) : (
				<CheckCircle2 className="text-success mt-0.5 size-4 shrink-0" aria-hidden="true" />
			)}
			<div className="min-w-0 flex-1 space-y-1.5">
				<AlertTitle>
					{failed ? m.admin_database_restore_result_failed_title() : m.admin_database_restore_result_completed_title()}
				</AlertTitle>
				<AlertDescription>
					<div className="space-y-1">
						<p>
							{failed
								? m.admin_database_restore_result_failed_description({ fileName: notice.fileName })
								: m.admin_database_restore_result_completed_description({ fileName: notice.fileName })}
						</p>
						{notice.reverted && <p>{m.admin_database_restore_result_reverted()}</p>}
						{notice.fingerprintMismatch && <p>{m.admin_database_restore_result_fingerprint_mismatch()}</p>}
						{notice.preRestoreBackup && <p>{m.admin_database_restore_result_pre_backup({ fileName: notice.preRestoreBackup })}</p>}
						<p>{m.admin_database_restore_result_completed_at({ date: formatFullDateTime(notice.completedAt) })}</p>
						{notice.durationMs !== null && (
							<p>
								{m.admin_database_restore_result_duration({
									duration: formatNumber(notice.durationMs / 1000, { maximumFractionDigits: 1 }),
								})}
							</p>
						)}
						<Button type="button" variant="outline" size="sm" className="mt-1" disabled={isAcknowledging} onClick={onAcknowledge}>
							{m.admin_database_restore_result_dismiss()}
						</Button>
					</div>
				</AlertDescription>
			</div>
		</Alert>
	);
}
