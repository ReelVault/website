import { cn } from "cn";
import { HeartPulse, Plus, RefreshCw, Upload, Wrench } from "lucide-react";
import { type ChangeEvent, type ReactNode, type RefObject, useRef, useState } from "react";

import { useAdminBackups } from "@/client/hooks/use-admin-backups";
import { useAdminRestoreResult } from "@/client/hooks/use-admin-restore-result";
import { useAdminSettings } from "@/client/hooks/use-admin-settings";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { StreamBlockDialog } from "@/components/stream-block-dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { BackupTargetsSection } from "./components/backup-targets-section";
import { BACKUP_UPLOAD_ENABLED_KEY, readBackupUploadSettings } from "./components/backup-upload-settings";
import { DatabaseBackupCard } from "./components/database-backup-card";
import { DatabaseMigrationsSection } from "./components/database-migrations-section";
import { DatabaseStatsGrid } from "./components/database-stats-grid";
import { DatabaseUploadControls } from "./components/database-upload-controls";
import { RestorePreviewDialog } from "./components/restore-preview-dialog";
import { RestoreResultNotice } from "./components/restore-result-notice";

const SKELETON_KEYS = ["1", "2", "3"] as const;

type BackupsState = ReturnType<typeof useAdminBackups>;
type BackupsQuery = BackupsState["backupsQuery"];
type IntegrityData = BackupsState["integrityMutation"]["data"];
function BackupsContent({
	backupsQuery,
	backups,
	isDeleting,
	isRestoring,
	onRetry,
	onDelete,
	onPreview,
}: {
	backupsQuery: BackupsQuery;
	backups: BackupsState["backups"];
	isDeleting: boolean;
	isRestoring: boolean;
	onRetry: () => void;
	onDelete: (fileName: string) => void;
	onPreview: (fileName: string) => void;
}) {
	let backupsContent: ReactNode;
	if (backupsQuery.isLoading) {
		backupsContent = (
			<div className="flex flex-col gap-3">
				{SKELETON_KEYS.map((key) => (
					<Skeleton key={key} className="h-16" />
				))}
			</div>
		);
	} else if (backupsQuery.isError && backupsQuery.data === undefined) {
		backupsContent = <AppErrorState title={m.admin_database_failed_to_fetch_list()} error={backupsQuery.error} onRetry={onRetry} />;
	} else if (backups.length === 0) {
		backupsContent = <AppEmptyState title={m.admin_database_no_backups()} description={m.admin_database_first_snapshot_hint()} />;
	} else {
		backupsContent = (
			<div className="flex flex-col gap-3">
				{backups.map((backup) => (
					<DatabaseBackupCard
						key={backup.fileName}
						backup={backup}
						isPending={isDeleting}
						onDelete={onDelete}
						onPreview={onPreview}
						restorePending={isRestoring}
					/>
				))}
			</div>
		);
	}

	return backupsContent;
}

function IntegrityResult({
	data,
	isPending,
	isError,
	error,
	onRetry,
}: {
	data: IntegrityData;
	isPending: boolean;
	isError: boolean;
	error: Error | null;
	onRetry: () => void;
}) {
	if (isPending) {
		return (
			<AdminSection title={m.admin_database_integrity_title()}>
				<Skeleton className="h-4 w-56" />
			</AdminSection>
		);
	}

	if (isError) {
		return (
			<AdminSection title={m.admin_database_integrity_title()}>
				<AppErrorState title={m.admin_database_integrity_failed()} error={error} onRetry={onRetry} />
			</AdminSection>
		);
	}

	if (!data) return null;

	return (
		<AdminSection title={m.admin_database_integrity_title()}>
			<p className={data.ok ? "text-success text-sm" : "text-destructive text-sm"}>
				{data.ok ? m.admin_database_integrity_ok() : m.admin_database_integrity_problems()}
			</p>
			{data.ok ? null : (
				<ul className="text-muted-foreground mt-2 list-disc pl-5 font-mono text-xs">
					{data.messages.map((message) => (
						<li key={message}>{message}</li>
					))}
				</ul>
			)}
		</AdminSection>
	);
}

function DatabaseHeaderActions({
	uploadEnabled,
	integrityPending,
	optimizePending,
	backupsFetching,
	uploadPending,
	createPending,
	uploadInputRef,
	onRefetch,
	onIntegrity,
	onOptimize,
	onUploadChange,
	onUploadClick,
	onCancelUpload,
	onCreateBackup,
}: {
	uploadEnabled: boolean;
	integrityPending: boolean;
	optimizePending: boolean;
	backupsFetching: boolean;
	uploadPending: boolean;
	createPending: boolean;
	uploadInputRef: RefObject<HTMLInputElement | null>;
	onRefetch: () => void;
	onIntegrity: () => void;
	onOptimize: () => void;
	onUploadChange: (event: ChangeEvent<HTMLInputElement>) => void;
	onUploadClick: () => void;
	onCancelUpload: () => void;
	onCreateBackup: () => void;
}) {
	return (
		<div className="flex flex-wrap items-center gap-2">
			<Button variant="outline" size="sm" disabled={integrityPending} onClick={onIntegrity}>
				<HeartPulse className="size-3.5" />
				{m.admin_database_check_integrity()}
			</Button>
			<Button variant="outline" size="sm" disabled={optimizePending} onClick={onOptimize}>
				<Wrench className="size-3.5" />
				{m.admin_database_optimize()}
			</Button>
			<Button variant="outline" size="sm" onClick={onRefetch} disabled={backupsFetching}>
				<RefreshCw className={cn("size-3.5", { "animate-spin": backupsFetching })} />
				{m.common_refresh()}
			</Button>
			{uploadEnabled && (
				<>
					<input
						ref={uploadInputRef}
						type="file"
						accept=".sqlite,application/vnd.sqlite3"
						aria-label={m.admin_database_upload_backup()}
						className="sr-only"
						onChange={onUploadChange}
					/>
					<Button variant="outline" size="sm" disabled={uploadPending} onClick={onUploadClick}>
						<Upload className="size-3.5" />
						{m.admin_database_upload_backup()}
					</Button>
				</>
			)}
			{uploadPending && (
				<div className="flex min-w-36 items-center gap-2" role="status">
					<Progress value={null} aria-label={m.admin_database_uploading_backup()} className="min-w-20 flex-1" />
					<Button type="button" variant="ghost" size="sm" onClick={onCancelUpload}>
						{m.admin_database_cancel_upload()}
					</Button>
				</div>
			)}
			<Button size="sm" onClick={onCreateBackup} disabled={createPending}>
				{createPending ? <RefreshCw className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
				{m.admin_database_create_backup()}
			</Button>
		</div>
	);
}

export default function AdminDatabasePage() {
	const {
		backupsQuery,
		backups,
		createBackupMutation,
		deleteBackupMutation,
		uploadBackupMutation,
		cancelBackupUpload,
		restoreMutation,
		restorePreviewMutation,
		restoreBlock,
		confirmRestoreBlock,
		dismissRestoreBlock,
		integrityMutation,
		optimizeMutation,
	} = useAdminBackups();
	const { settings, updateSettings, isUpdating: isUpdatingSettings } = useAdminSettings();
	const { notice: restoreResultNotice, acknowledge: acknowledgeRestoreResult, isAcknowledging } = useAdminRestoreResult();
	const uploadInputRef = useRef<HTMLInputElement>(null);
	const [previewFile, setPreviewFile] = useState<string | null>(null);
	const { enabled: uploadEnabled, maxBytes: uploadMaxBytes } = readBackupUploadSettings(settings);
	let backupsStatus: "loading" | "error" | "ready" = "ready";
	if (backupsQuery.isLoading) backupsStatus = "loading";
	else if (backupsQuery.isError && backupsQuery.data === undefined) backupsStatus = "error";

	const handleRefetch = () => {
		detach(backupsQuery.refetch());
	};

	const handleCreateBackup = async () => {
		if (createBackupMutation.isPending) return;

		const backup = await createBackupMutation.mutateAsync();
		toast.success(m.admin_database_backup_created({ fileName: backup.fileName }));
	};

	const handleUploadSelected = (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.currentTarget.files?.[0];
		event.currentTarget.value = "";
		if (file) uploadBackupMutation.mutate(file);
	};

	const handleDeleteBackup = async (fileName: string) => {
		if (deleteBackupMutation.isPending) return;

		await deleteBackupMutation.mutateAsync(fileName);
		toast.success(m.admin_database_backup_deleted());
	};

	return (
		<div className="flex flex-col gap-6">
			<StreamBlockDialog
				isOpen={restoreBlock !== null}
				title={m.admin_database_stream_block_title()}
				description={m.admin_database_stream_block_description({ activeStreams: restoreBlock?.activeStreams ?? 0 })}
				confirmLabel={m.admin_database_stream_block_confirm()}
				isPending={restoreMutation.isPending}
				onConfirm={confirmRestoreBlock}
				onCancel={dismissRestoreBlock}
			/>
			<RestorePreviewDialog
				open={previewFile !== null}
				onOpenChange={(open) => {
					if (!open) setPreviewFile(null);
				}}
				fileName={previewFile ?? ""}
				previewMutation={restorePreviewMutation}
				restorePending={restoreMutation.isPending}
				onRestore={async (fileName, pathRemap, confirmToken) => {
					await restoreMutation.mutateAsync({ fileName, pathRemap, confirmToken });
					toast.success(m.admin_database_restore_queued());
				}}
			/>
			{restoreResultNotice && (
				<RestoreResultNotice
					notice={restoreResultNotice}
					isAcknowledging={isAcknowledging}
					onAcknowledge={() => detach(acknowledgeRestoreResult())}
				/>
			)}
			<AdminPageHeader
				title={m.admin_database_heading()}
				actions={
					<DatabaseHeaderActions
						uploadEnabled={uploadEnabled}
						integrityPending={integrityMutation.isPending}
						optimizePending={optimizeMutation.isPending}
						backupsFetching={backupsQuery.isFetching}
						uploadPending={uploadBackupMutation.isPending}
						createPending={createBackupMutation.isPending}
						uploadInputRef={uploadInputRef}
						onRefetch={handleRefetch}
						onIntegrity={() => detach(integrityMutation.mutateAsync())}
						onOptimize={() => detach(optimizeMutation.mutateAsync())}
						onUploadChange={handleUploadSelected}
						onUploadClick={() => uploadInputRef.current?.click()}
						onCancelUpload={cancelBackupUpload}
						onCreateBackup={() => detach(handleCreateBackup())}
					/>
				}
			/>

			<DatabaseUploadControls
				enabled={uploadEnabled}
				maxBytes={uploadMaxBytes}
				isUpdating={isUpdatingSettings}
				onToggle={(enabled) => {
					if (isUpdatingSettings) return;
					detach(updateSettings({ [BACKUP_UPLOAD_ENABLED_KEY]: enabled }));
				}}
			/>

			<DatabaseStatsGrid backups={backups} status={backupsStatus} />

			<IntegrityResult
				data={integrityMutation.data}
				isPending={integrityMutation.isPending}
				isError={integrityMutation.isError}
				error={integrityMutation.error}
				onRetry={() => detach(integrityMutation.mutateAsync())}
			/>

			<DatabaseMigrationsSection />

			<BackupTargetsSection />

			<AdminSection title={m.admin_database_available_snapshots()} description={m.admin_database_retention_notice()}>
				<BackupsContent
					backupsQuery={backupsQuery}
					backups={backups}
					isDeleting={deleteBackupMutation.isPending}
					isRestoring={restoreMutation.isPending}
					onRetry={handleRefetch}
					onDelete={(fileName) => detach(handleDeleteBackup(fileName))}
					onPreview={setPreviewFile}
				/>
			</AdminSection>
		</div>
	);
}
