import type { DownloadsListItem } from "@reelvault/sdk/client";
import { Link } from "@tanstack/react-router";
import { RotateCcw, Trash2 } from "lucide-react";

import { ConfirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { translateCode } from "@/utils/translate-error";

import { DownloadCardSurface } from "./download-card-surface";

/** Card for a failed / cancelled download; retry queues the same file and quality again. */
export function FailedDownloadCard({
	job,
	onDelete,
	onRetry,
	isRetrying,
}: {
	job: DownloadsListItem;
	// May return the delete promise so the confirmation dialog can await it.
	onDelete: (jobId: string) => Promise<void> | void;
	onRetry: (jobId: string) => void;
	isRetrying: boolean;
}) {
	return (
		<DownloadCardSurface tone="failed" className="gap-3 sm:flex-row sm:items-center sm:justify-between">
			<div className="flex min-w-0 items-center gap-3">
				<div className="bg-destructive/10 text-destructive flex size-9 shrink-0 items-center justify-center rounded-xl">
					<Trash2 className="size-4" aria-hidden="true" />
				</div>
				<div className="min-w-0">
					<div className="flex items-center gap-2">
						<p className="truncate text-xs font-semibold">{job.title}</p>
						<Badge size="sm" variant="destructive">
							{job.status === "cancelled" ? m.common_cancelled() : m.common_error()}
						</Badge>
					</div>
					{job.errorCode && <p className="text-destructive truncate text-xs">{translateCode(job.errorCode, m.download_failed())}</p>}
				</div>
			</div>

			<div className="flex items-center gap-2">
				{job.metadataId && (
					<Button
						variant="ghost"
						size="sm"
						nativeButton={false}
						render={<Link to="/details/$id" params={{ id: job.metadataId }} preloadDelay={250} />}
					>
						{m.user_open_title()}
					</Button>
				)}
				<Button variant="outline" size="sm" disabled={isRetrying} onClick={() => onRetry(job.id)}>
					<RotateCcw className="size-3.5" aria-hidden="true" />
					{m.user_retry_download()}
				</Button>
				<ConfirmAction
					trigger={
						<Button tone="muted" variant="ghost" size="sm">
							{m.user_delete_entry()}
						</Button>
					}
					title={m.user_delete_file_confirm()}
					description={m.user_buffered_file_removal()}
					confirmLabel={m.admin_logs_delete_file()}
					onConfirm={() => onDelete(job.id)}
				/>
			</div>
		</DownloadCardSurface>
	);
}
