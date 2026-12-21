import { Clock, Database, Download, Eye, Trash2 } from "lucide-react";

import { reelvault } from "@/client/client";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { downloadResponse } from "@/utils/download-response";
import { formatFileSize } from "@/utils/file-utils";
import { formatFullDateTime } from "@/utils/format-utils";

import type { BackupItem } from "./database-stats-grid";

interface DatabaseBackupCardProps {
	backup: BackupItem;
	isPending: boolean;
	onDelete: (fileName: string) => void;
	onPreview: (fileName: string) => void;
	restorePending: boolean;
}

export function DatabaseBackupCard({ backup, isPending, onDelete, onPreview, restorePending }: DatabaseBackupCardProps) {
	return (
		<Card variant="subtle" padding="none">
			<div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex items-center gap-3.5">
					<div className="border-primary/20 bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg border">
						<Database className="size-4" />
					</div>
					<div className="min-w-0">
						<h3 className="text-foreground truncate font-mono text-sm font-semibold">{backup.fileName}</h3>
						<p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2 text-xs">
							<span className="flex items-center gap-1">
								<Clock className="size-3" />
								{formatFullDateTime(backup.createdAt)}
							</span>
							<span>{m.common_dot_separator()}</span>
							<span className="text-foreground font-mono">{formatFileSize(backup.sizeBytes)}</span>
						</p>
					</div>
				</div>

				<div className="flex shrink-0 items-center gap-2">
					<Button
						variant="ghost"
						size="sm"
						onClick={() =>
							detach(downloadResponse(reelvault.admin.database.downloadBackup(backup.fileName), { fallbackFilename: backup.fileName }))
						}
					>
						<Download className="size-3.5" />
						{m.admin_database_download()}
					</Button>
					<Button variant="ghost" size="sm" disabled={restorePending} onClick={() => onPreview(backup.fileName)}>
						<Eye className="size-3.5" />
						{m.admin_database_preview_restore()}
					</Button>
					<ConfirmAction
						trigger={
							<Button variant="destructive-ghost" size="sm" disabled={isPending}>
								<Trash2 className="size-3.5" />
								{m.common_delete()}
							</Button>
						}
						title={m.admin_database_delete_named_confirm({ fileName: backup.fileName })}
						description={m.admin_database_delete_disk_notice()}
						confirmLabel={m.admin_database_delete_backup()}
						onConfirm={() => onDelete(backup.fileName)}
					/>
				</div>
			</div>
		</Card>
	);
}
