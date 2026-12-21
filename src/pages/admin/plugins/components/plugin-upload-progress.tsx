import { CheckCircle2, Circle, X, XCircle } from "lucide-react";
import { useEffect } from "react";

import type { PluginArchiveEntry, PluginArchiveSummary } from "@/client/hooks/use-plugin-catalog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";

function statusLabel(entry: PluginArchiveEntry): string {
	switch (entry.status) {
		case "queued":
			return m.admin_plugins_upload_status_queued();
		case "checking":
			return m.admin_plugins_upload_status_checking();
		case "uploading":
			return m.admin_plugins_upload_status_uploading();
		case "installing":
			return m.admin_plugins_upload_status_installing();
		case "installed":
			return m.admin_plugins_upload_status_installed();
		case "failed":
			return m.admin_plugins_upload_status_failed();
		default:
			return m.admin_plugins_upload_status_failed();
	}
}

function StatusIcon({ entry }: { entry: PluginArchiveEntry }) {
	switch (entry.status) {
		case "checking":
		case "uploading":
		case "installing":
			return <Spinner aria-hidden="true" />;
		case "installed":
			return <CheckCircle2 className="text-success size-4" aria-hidden="true" />;
		case "queued":
			return <Circle className="text-muted-foreground size-4" aria-hidden="true" />;
		case "failed":
			return <XCircle className="text-destructive size-4" aria-hidden="true" />;
		default:
			return <XCircle className="text-destructive size-4" aria-hidden="true" />;
	}
}

/** Per-file statuses, reused by the fixed queue card and the upload page's result section. */
export function PluginUploadStatusList({ entries, currentEntryId }: { entries: PluginArchiveEntry[]; currentEntryId?: string }) {
	return (
		<div className="flex max-h-60 flex-col gap-2 overflow-y-auto">
			{entries.map((entry) => (
				<div key={entry.id} className="flex flex-col gap-1">
					<div className="flex items-center gap-2">
						<StatusIcon entry={entry} />
						<span className="text-foreground min-w-0 flex-1 truncate text-xs font-medium" title={entry.file.name}>
							{entry.file.name}
						</span>
						<span className="text-muted-foreground shrink-0 font-mono text-xs">{formatFileSize(entry.file.size)}</span>
					</div>
					<div className="flex items-center justify-between gap-2 pl-6">
						<span className={entry.status === "failed" ? "text-destructive text-xs" : "text-muted-foreground text-xs"}>
							{statusLabel(entry)}
						</span>
						{currentEntryId === entry.id && entry.totalBytes > 0 && entry.status === "uploading" && (
							<span className="text-muted-foreground font-mono text-xs">
								{m.common_percent_value({ value: Math.round((entry.uploadedBytes / entry.totalBytes) * 100) })}
							</span>
						)}
					</div>
					{entry.error && (
						<span className="bg-destructive/10 text-destructive rounded-md px-2 py-1 text-xs wrap-break-word">{entry.error}</span>
					)}
				</div>
			))}
		</div>
	);
}

interface PluginUploadProgressProps {
	entries: PluginArchiveEntry[];
	summary: PluginArchiveSummary | null;
	onClose: () => void;
}

/**
 * Fixed bottom-right card tracking a plugin archive upload batch: overall
 * progress + ETA, per-file status, and inline errors. Auto-closes after a
 * fully successful batch; stays visible when anything failed so the errors
 * can be reviewed.
 */
export function PluginUploadProgress({ entries, summary, onClose }: PluginUploadProgressProps) {
	const allDone = summary !== null && summary.doneCount >= summary.total;
	const anyFailed = entries.some((entry) => entry.status === "failed");

	useEffect(() => {
		const timer = setTimeout(() => {
			if (!allDone || anyFailed || entries.length === 0) return;

			onClose();
		}, 2000);

		return () => clearTimeout(timer);
	}, [allDone, anyFailed, entries.length, onClose]);

	if (entries.length === 0) return null;

	const isRunning = summary !== null && summary.doneCount < summary.total;

	return (
		<div className="border-border bg-popover/95 fixed right-4 bottom-4 z-(--z-toast) flex w-90 max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-2xl border p-4 shadow-2xl shadow-black/30 backdrop-blur">
			<div className="flex items-center justify-between gap-2">
				<span className="text-foreground text-sm font-bold">
					{m.admin_plugins_upload_panel_title()}
					{summary && (
						<span className="text-muted-foreground ml-2 font-mono">
							{m.admin_plugins_upload_files_counter({ done: summary.doneCount, total: summary.total })}
						</span>
					)}
				</span>
				{!isRunning && (
					<Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label={m.common_close()}>
						<X className="size-4" />
					</Button>
				)}
			</div>

			{summary && (
				<Progress value={summary.overallPercent} aria-label={m.common_progress()} className="w-full gap-1.5">
					<div className="text-muted-foreground flex w-full justify-between gap-1 text-xs font-medium">
						<span>
							{m.admin_plugins_upload_overall_stats({
								percent: summary.overallPercent,
								uploaded: formatFileSize(summary.uploadedBytes),
								total: formatFileSize(summary.totalBytes),
							})}
						</span>
						{summary.etaSeconds !== null && (
							<span className="text-primary font-bold">{m.admin_plugins_upload_eta({ seconds: summary.etaSeconds })}</span>
						)}
					</div>
				</Progress>
			)}

			<PluginUploadStatusList entries={entries} currentEntryId={summary?.currentEntry?.id} />
		</div>
	);
}
