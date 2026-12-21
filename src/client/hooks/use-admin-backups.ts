import type { AdminDatabaseRestoreRequest, LibraryPathMapping, MaintenanceConfirmBody } from "@reelvault/sdk/common";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { m } from "@/paraglide/messages";
import { activeStreamsBlocking } from "@/utils/stream-block";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { adminKeys } from "../utils/query-keys";

/** A restore that the server held back because streams are playing, waiting for the admin to confirm. */
export interface RestoreStreamBlock {
	fileName: string;
	activeStreams: number;
	pathRemap: LibraryPathMapping[];
	confirmToken?: string;
}

/** A restore must carry the token from its own reviewed preview. */
export type ConfirmedRestoreRequest = AdminDatabaseRestoreRequest & Partial<MaintenanceConfirmBody>;

/** Backup files can be large over LAN/WAN, so upload gets a longer budget than a normal request. */
export const BACKUP_UPLOAD_TIMEOUT_MS = 5 * 60_000;

/** Allows at least 1 MiB/s on top of the five-minute floor for multi-gigabyte backups. */
export function backupUploadTimeoutMs(fileSize: number): number {
	const size = Number.isFinite(fileSize) && fileSize > 0 ? fileSize : 0;

	return Math.max(BACKUP_UPLOAD_TIMEOUT_MS, Math.ceil(size / (1024 * 1024)) * 1000);
}

export function useAdminBackups() {
	const queryClient = useQueryClient();
	const [restoreBlock, setRestoreBlock] = useState<RestoreStreamBlock | null>(null);
	const uploadAbortRef = useRef<AbortController | null>(null);
	const uploadCancelledRef = useRef(false);

	const backupsQuery = useQuery({
		queryKey: adminKeys.backups(),
		queryFn: () => reelvault.admin.database.listBackups(),
		staleTime: 30_000,
	});

	const createBackupMutation = useMutation({
		mutationFn: () => reelvault.admin.database.createBackup(),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.backups() });
		},
		onError: (error) => toastError(m.admin_database_failed_to_create(), error),
	});

	const uploadBackupMutation = useMutation({
		mutationFn: (file: File) => {
			uploadAbortRef.current?.abort();
			const controller = new AbortController();
			uploadAbortRef.current = controller;
			uploadCancelledRef.current = false;
			return reelvault.admin.database
				.uploadBackup(file, {
					timeoutMs: backupUploadTimeoutMs(file.size),
					signal: controller.signal,
				})
				.finally(() => {
					if (uploadAbortRef.current === controller) uploadAbortRef.current = null;
				});
		},
		onSuccess: async (backup) => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.backups() });
			toast.success(m.admin_database_backup_uploaded({ fileName: backup.fileName }));
		},
		onError: (error) => {
			if (uploadCancelledRef.current) {
				uploadCancelledRef.current = false;

				return;
			}
			toastError(m.admin_database_failed_to_upload(), error);
		},
	});

	const cancelBackupUpload = () => {
		uploadCancelledRef.current = true;
		uploadAbortRef.current?.abort();
	};

	const deleteBackupMutation = useMutation({
		mutationFn: (fileName: string) => reelvault.admin.database.deleteBackup(fileName),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.backups() });
		},
		onError: (error) => toastError(m.admin_database_failed_to_delete(), error),
	});

	/** Runs SQLite's quick check on the live database; the result is shown, not cached. */
	const integrityMutation = useMutation({
		mutationFn: () => reelvault.admin.database.getIntegrity(),
		onSuccess: async () => {
			// The check reads the live database file; keep the backup list's file metadata fresh.
			await queryClient.invalidateQueries({ queryKey: adminKeys.backups() });
		},
		onError: (error) => toastError(m.admin_database_integrity_failed(), error),
	});

	const optimizeMutation = useMutation({
		mutationFn: () => reelvault.admin.database.optimize(),
		onSuccess: async () => {
			// VACUUM can change the backup file sizes shown on this page.
			await queryClient.invalidateQueries({ queryKey: adminKeys.backups() });
			toast.success(m.admin_database_optimized());
		},
		onError: (error) => toastError(m.admin_database_optimize_failed(), error),
	});

	/** Read-only preview of one backup, including the optional library path remap plan. */
	const restorePreviewMutation = useMutation({
		mutationFn: (body: AdminDatabaseRestoreRequest) => reelvault.admin.database.previewRestore(body),
		onError: (error) => toastError(m.admin_database_restore_preview_failed(), error),
	});

	// A restore restarts the server, which ends the streams playing, so the server holds it back while any play.
	// The warning offers to restore anyway (`force`); any other error is reported as before.
	const restoreMutation = useMutation({
		mutationFn: ({ fileName, force, pathRemap, confirmToken }: ConfirmedRestoreRequest) =>
			reelvault.admin.database.restore(fileName, { force, pathRemap, confirmToken }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.backups() });
		},
		onError: (error, { fileName, force, pathRemap, confirmToken }) => {
			const activeStreams = activeStreamsBlocking(error);
			if (activeStreams !== null && force !== true) {
				setRestoreBlock({ fileName, activeStreams, pathRemap: pathRemap ?? [], ...(confirmToken ? { confirmToken } : {}) });

				return;
			}

			toastError(m.admin_database_failed_to_restore(), error);
		},
	});

	/** Runs the held-back restore again with `force`, keeping the reviewed plan and token. */
	const confirmRestoreBlock = () => {
		const block = restoreBlock;
		setRestoreBlock(null);
		if (block) {
			restoreMutation.mutate({
				fileName: block.fileName,
				force: true,
				pathRemap: block.pathRemap,
				...(block.confirmToken ? { confirmToken: block.confirmToken } : {}),
			});
		}
	};

	return {
		backupsQuery,
		backups: backupsQuery.data ?? [],
		createBackupMutation,
		deleteBackupMutation,
		uploadBackupMutation,
		cancelBackupUpload,
		restoreMutation,
		restorePreviewMutation,
		restoreBlock,
		confirmRestoreBlock,
		dismissRestoreBlock: () => setRestoreBlock(null),
		integrityMutation,
		optimizeMutation,
	};
}
