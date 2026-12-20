import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";

/** Upload switch and cap context right where backups are restored, without leaving for system settings. */
export function DatabaseUploadControls({
	enabled,
	maxBytes,
	isUpdating,
	onToggle,
}: {
	enabled: boolean;
	maxBytes: number;
	isUpdating: boolean;
	onToggle: (enabled: boolean) => void;
}) {
	return (
		<div className="border-border bg-muted/20 flex flex-col gap-2 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
			<div className="flex items-center gap-2">
				<Switch
					id="backup-upload-enabled"
					aria-label={m.admin_settings_backup_upload_enabled()}
					checked={enabled}
					disabled={isUpdating}
					onCheckedChange={onToggle}
				/>
				<Label htmlFor="backup-upload-enabled">{m.admin_settings_backup_upload_enabled()}</Label>
			</div>
			<div className="flex flex-col gap-0.5 sm:max-w-xl sm:text-right">
				<p className="text-muted-foreground text-xs">
					{enabled ? m.admin_settings_backup_upload_enabled_description() : m.admin_database_upload_disabled_hint()}
				</p>
				<p className="text-muted-foreground text-xs">{m.admin_database_upload_limit_hint({ limit: formatFileSize(maxBytes) })}</p>
			</div>
		</div>
	);
}
