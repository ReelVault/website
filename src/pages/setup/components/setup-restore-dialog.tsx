import { Link } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";

import { useSetupRestore } from "@/client/hooks/use-setup-restore";
import type { SetupRestoreQueuedResponse } from "@/client/local-api";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { AsyncButton } from "@/components/async-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { RestorePreviewDetails } from "@/pages/admin/database/components/restore-preview-dialog";
import { remapFromRows, type RemapRow, validateRemapRows } from "@/pages/admin/database/components/restore-preview-utils";
import { RestoreRemapEditor } from "@/pages/admin/database/components/restore-remap-editor";
import { MaintenanceConfirmation } from "@/pages/admin/settings/components/confirm-preview-dialog";
import { m } from "@/paraglide/messages";

interface SetupRestoreDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	tokenRequired: boolean;
	setupToken: string;
	onSetupTokenChange: (value: string) => void;
}

function validateInputs(fileName: string, setupToken: string, tokenRequired: boolean): { fileName?: string; token?: string } {
	const errors: { fileName?: string; token?: string } = {};
	if (fileName.trim() === "") errors.fileName = m.setup_restore_file_required();
	if (tokenRequired && setupToken.trim() === "") errors.token = m.setup_restore_token_required();

	return errors;
}

function errorMessage(isError: boolean, error: Error | null, fallback: string): string | undefined {
	if (!isError) return undefined;

	return getSdkErrorMessage(error) ?? fallback;
}

function SetupRestoreError({ title, description }: { title: string; description: string }) {
	return (
		<Alert variant="destructive">
			<AlertTitle>{title}</AlertTitle>
			<AlertDescription>{description}</AlertDescription>
		</Alert>
	);
}

function FieldErrorText({ id, error }: { id: string; error?: string | undefined }) {
	if (!error) return null;

	return (
		<p id={id} role="alert" className="text-destructive text-xs">
			{error}
		</p>
	);
}

function SetupRestoreFields({
	fileName,
	setupToken,
	tokenRequired,
	fileNameError,
	tokenError,
	onFileNameChange,
	onTokenChange,
}: {
	fileName: string;
	setupToken: string;
	tokenRequired: boolean;
	fileNameError?: string | undefined;
	tokenError?: string | undefined;
	onFileNameChange: (value: string) => void;
	onTokenChange: (value: string) => void;
}) {
	return (
		<div className="grid gap-4 sm:grid-cols-2">
			<div className="flex flex-col gap-1.5">
				<Label htmlFor="setup-restore-file">{m.setup_restore_file_label()}</Label>
				<Input
					id="setup-restore-file"
					value={fileName}
					onChange={(event) => onFileNameChange(event.target.value)}
					placeholder={m.setup_restore_file_placeholder()}
					autoComplete="off"
					aria-invalid={fileNameError ? true : undefined}
					aria-describedby={fileNameError ? "setup-restore-file-error" : undefined}
				/>
				<FieldErrorText id="setup-restore-file-error" error={fileNameError} />
			</div>
			{tokenRequired && (
				<div className="flex flex-col gap-1.5">
					<Label htmlFor="setup-restore-token">{m.setup_token_label()}</Label>
					<Input
						id="setup-restore-token"
						value={setupToken}
						onChange={(event) => onTokenChange(event.target.value)}
						autoComplete="off"
						aria-invalid={tokenError ? true : undefined}
						aria-describedby={tokenError ? "setup-restore-token-error" : undefined}
					/>
					<FieldErrorText id="setup-restore-token-error" error={tokenError} />
				</div>
			)}
		</div>
	);
}

function SetupRestoreQueuedView({ queued, onClose }: { queued: SetupRestoreQueuedResponse; onClose: () => void }) {
	return (
		<>
			<DialogHeader className="gap-1.5">
				<DialogTitle>{m.setup_restore_restarting()}</DialogTitle>
				<DialogDescription>{m.setup_restore_restart_description({ fileName: queued.restoredFrom })}</DialogDescription>
			</DialogHeader>
			<div role="status" className="flex flex-col gap-1 text-xs">
				{queued.preRestoreBackup && (
					<p className="text-muted-foreground">{m.setup_restore_restart_pre_backup({ fileName: queued.preRestoreBackup })}</p>
				)}
			</div>
			<DialogFooter className="gap-2 sm:justify-end">
				<Button type="button" variant="outline" onClick={onClose}>
					{m.common_close()}
				</Button>
				<Button nativeButton={false} render={<Link to="/auth/login" />}>
					{m.setup_go_to_login()}
				</Button>
			</DialogFooter>
		</>
	);
}

/** Clean-install restore flow: preview a backups-folder file, review the plan, confirm and watch the restart state. */
export function SetupRestoreDialog({ open, onOpenChange, tokenRequired, setupToken, onSetupTokenChange }: SetupRestoreDialogProps) {
	const { previewMutation, confirmMutation } = useSetupRestore();
	const [fileName, setFileName] = useState("");
	const [rows, setRows] = useState<RemapRow[]>([]);
	const [fileNameError, setFileNameError] = useState<string | undefined>();
	const [tokenError, setTokenError] = useState<string | undefined>();
	const issues = validateRemapRows(rows);
	const hasIssues = Object.values(issues).some((issue) => issue !== undefined);
	const pathRemap = remapFromRows(rows);
	const preview = previewMutation.data;
	const queued = confirmMutation.data;

	const resetPreview = () => {
		previewMutation.reset();
		confirmMutation.reset();
	};

	const changeFileName = (value: string) => {
		setFileName(value);
		setFileNameError(undefined);
		resetPreview();
	};

	const changeToken = (value: string) => {
		onSetupTokenChange(value);
		setTokenError(undefined);
		resetPreview();
	};

	const changeRows = (next: (current: RemapRow[]) => RemapRow[]) => {
		setRows(next);
		resetPreview();
	};

	const handlePreview = () => {
		const errors = validateInputs(fileName, setupToken, tokenRequired);
		setFileNameError(errors.fileName);
		setTokenError(errors.token);
		if (errors.fileName !== undefined || errors.token !== undefined || hasIssues) return;

		previewMutation.mutate({
			body: { fileName: fileName.trim(), ...(pathRemap.length > 0 ? { pathRemap } : {}) },
			setupToken: setupToken.trim(),
		});
	};

	const handleConfirm = async (confirmToken: string) => {
		await confirmMutation.mutateAsync({
			body: {
				fileName: fileName.trim(),
				...(preview?.blockedByStreams ? { force: true } : {}),
				...(pathRemap.length > 0 ? { pathRemap } : {}),
			},
			setupToken: setupToken.trim(),
			confirmToken,
		});
	};

	const handleOpenChange = (next: boolean) => {
		if (next || !confirmMutation.isPending) onOpenChange(next);
	};

	const previewError = errorMessage(previewMutation.isError, previewMutation.error, m.setup_restore_preview_failed());
	const confirmError = errorMessage(confirmMutation.isError, confirmMutation.error, m.setup_restore_failed());

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent size="3xl">
				{queued ? (
					<SetupRestoreQueuedView queued={queued} onClose={() => onOpenChange(false)} />
				) : (
					<>
						<DialogHeader className="gap-1.5">
							<DialogTitle>{m.setup_restore_title()}</DialogTitle>
							<DialogDescription>{m.setup_restore_description()}</DialogDescription>
						</DialogHeader>

						<div className="flex flex-col gap-4">
							<p className="text-warning flex items-start gap-2 text-xs" role="status">
								<AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
								<span>{m.admin_database_restore_warning()}</span>
							</p>

							<SetupRestoreFields
								fileName={fileName}
								setupToken={setupToken}
								tokenRequired={tokenRequired}
								fileNameError={fileNameError}
								tokenError={tokenError}
								onFileNameChange={changeFileName}
								onTokenChange={changeToken}
							/>

							{previewMutation.isPending && (
								<div className="flex flex-col gap-2" aria-busy="true">
									<Skeleton className="h-8" />
									<Skeleton className="h-32" />
								</div>
							)}

							{previewError && <SetupRestoreError title={m.setup_restore_preview_failed()} description={previewError} />}
							{preview && <RestorePreviewDetails preview={preview} />}

							<RestoreRemapEditor
								rows={rows}
								issues={issues}
								disabled={confirmMutation.isPending}
								onChangeRows={changeRows}
								footer={
									<AsyncButton
										type="button"
										variant="outline"
										size="sm"
										className="w-fit"
										isPending={previewMutation.isPending}
										pendingLabel={m.setup_restore_previewing()}
										disabled={hasIssues || confirmMutation.isPending}
										onClick={handlePreview}
									>
										{preview ? m.admin_database_restore_refresh_preview() : m.setup_restore_preview()}
									</AsyncButton>
								}
							/>

							{hasIssues && <p className="text-destructive text-xs">{m.admin_database_restore_remap_invalid()}</p>}
							{preview && (
								<p className="text-muted-foreground text-xs">
									{m.admin_database_restore_fingerprint_hint({ operationId: preview.operationId })}
								</p>
							)}
							{confirmError && <SetupRestoreError title={m.setup_restore_failed()} description={confirmError} />}
						</div>

						<DialogFooter className="gap-3 border-t sm:justify-between">
							<Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={confirmMutation.isPending}>
								{m.common_cancel()}
							</Button>
							{preview && (
								<MaintenanceConfirmation
									className="w-full sm:w-80"
									confirmToken={preview.confirmToken}
									disabled={confirmMutation.isPending || hasIssues || previewMutation.isPending}
									applyLabel={m.setup_restore_confirm()}
									onApply={handleConfirm}
								/>
							)}
						</DialogFooter>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
