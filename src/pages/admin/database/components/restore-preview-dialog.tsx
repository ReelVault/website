import type {
	AdminDatabaseRestorePreview,
	AdminDatabaseRestoreRequest,
	LibraryPathMapping,
	MaintenancePreviewResponse,
} from "@reelvault/sdk/common";
import type { UseMutationResult } from "@tanstack/react-query";
import { AlertTriangle, Plus, RefreshCw, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminFormSection, AdminSection } from "@/pages/admin/admin-ui";
import { MaintenanceConfirmation } from "@/pages/admin/settings/components/confirm-preview-dialog";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";
import { formatFullDateTime, formatNumber } from "@/utils/format-utils";
import { newRemapRow, type RemapIssue, type RemapRow, remapFromRows, validateRemapRows } from "./restore-preview-utils";

interface RestorePreviewDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	fileName: string;
	previewMutation: UseMutationResult<
		AdminDatabaseRestorePreview & Pick<MaintenancePreviewResponse, "confirmToken" | "expiresAt" | "operationId">,
		Error,
		AdminDatabaseRestoreRequest
	>;
	onRestore: (fileName: string, pathRemap: LibraryPathMapping[], confirmToken: string) => Promise<unknown>;
	restorePending: boolean;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="flex flex-col gap-0.5">
			<dt className="text-muted-foreground text-xs">{label}</dt>
			<dd className="text-foreground min-w-0 text-xs font-medium break-all">{children}</dd>
		</div>
	);
}

const DIRECTION_LABEL = {
	upgrade: () => m.admin_database_restore_direction_upgrade(),
	downgrade: () => m.admin_database_restore_direction_downgrade(),
	same: () => m.admin_database_restore_direction_same(),
} as const;

const ISSUE_LABEL = {
	empty: () => m.admin_database_restore_remap_issue_empty(),
	traversal: () => m.admin_database_restore_remap_issue_traversal(),
	not_absolute: () => m.admin_database_restore_remap_issue_not_absolute(),
	identity: () => m.admin_database_restore_remap_issue_identity(),
	duplicate_from: () => m.admin_database_restore_remap_issue_duplicate_from(),
	duplicate_to: () => m.admin_database_restore_remap_issue_duplicate_to(),
	overlap: () => m.admin_database_restore_remap_issue_overlap(),
} as const satisfies Record<RemapIssue, () => string>;

/** Read-only facts from the server's dry run; no deduction happens in the browser. */
export function RestorePreviewDetails({ preview }: { preview: AdminDatabaseRestorePreview }) {
	return (
		<AdminSection contentClassName="flex flex-col gap-4">
			<dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
				<Detail label={m.admin_database_restore_preview_manifest()}>{preview.manifestStatus}</Detail>
				<Detail label={m.admin_database_restore_preview_file()}>{preview.backup.fileName}</Detail>
				<Detail label={m.admin_database_restore_preview_created()}>{formatFullDateTime(preview.backup.createdAt)}</Detail>
				<Detail label={m.admin_database_restore_preview_size()}>{formatFileSize(preview.backup.sizeBytes)}</Detail>
				<Detail label={m.admin_database_restore_preview_server_version()}>{preview.backup.serverVersion}</Detail>
				<Detail label={m.admin_database_restore_preview_schema_version()}>
					{preview.backup.schemaVersion ?? m.common_none_lowercase()}
				</Detail>
			</dl>

			<div className="flex flex-col gap-1.5">
				<h4 className="text-sm font-medium">{m.admin_database_restore_preview_tables()}</h4>
				<ul className="text-muted-foreground grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
					{preview.tables.map((table) => (
						<li key={table.table} className="flex justify-between gap-2">
							<span className="truncate font-mono">{table.table}</span>
							<span className="font-mono">{formatNumber(table.rows)}</span>
						</li>
					))}
				</ul>
			</div>

			<dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<Detail label={m.admin_database_restore_preview_direction()}>{DIRECTION_LABEL[preview.migration.direction]()}</Detail>
				<Detail label={m.admin_database_restore_preview_applied()}>
					{formatNumber(preview.migration.backupApplied)} {m.common_breadcrumb_separator()} {formatNumber(preview.migration.liveApplied)}
				</Detail>
				<Detail label={m.admin_database_restore_preview_pending()}>{formatNumber(preview.migration.pendingAfterRestore)}</Detail>
				<Detail label={m.admin_database_restore_preview_tags()}>
					{preview.migration.backupTags.length > 0 ? preview.migration.backupTags.join(", ") : m.common_none_lowercase()}
				</Detail>
			</dl>

			<dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
				<Detail label={m.admin_database_restore_preview_streams()}>{formatNumber(preview.activeStreams)}</Detail>
				<Detail label={m.admin_database_restore_preview_disk_required()}>{formatFileSize(preview.diskSpace.requiredBytes)}</Detail>
				<Detail label={m.admin_database_restore_preview_disk_available()}>{formatFileSize(preview.diskSpace.availableBytes)}</Detail>
			</dl>
			{preview.blockedByStreams && (
				<p className="text-warning flex items-center gap-2 text-xs" role="status">
					<AlertTriangle className="size-3.5" aria-hidden="true" />
					{m.admin_database_restore_preview_stream_block({ activeStreams: preview.activeStreams })}
				</p>
			)}
			{!preview.diskSpace.sufficient && <p className="text-destructive text-xs">{m.admin_database_restore_preview_disk_low()}</p>}

			<div className="flex flex-col gap-1.5">
				<h4 className="text-sm font-medium">{m.admin_database_restore_preview_remap_plan()}</h4>
				{preview.pathRemap.mappings.length === 0 ? (
					<p className="text-muted-foreground text-xs">{m.admin_database_restore_remap_empty()}</p>
				) : (
					<ul className="font-mono text-xs">
						{preview.pathRemap.mappings.map((mapping) => (
							<li key={`${mapping.from}-${mapping.to}`} className="break-all">
								{`${mapping.from} → ${mapping.to}`}
							</li>
						))}
					</ul>
				)}
				<p className="text-muted-foreground text-xs">
					{m.admin_database_restore_preview_rewrites({
						libraries: formatNumber(preview.pathRemap.rewrites.libraryPaths),
						files: formatNumber(preview.pathRemap.rewrites.mediaFiles),
					})}
				</p>
				{preview.pathRemap.unmappedRoots.length > 0 && (
					<p className="text-warning text-xs">
						{m.admin_database_restore_preview_unmapped({ roots: preview.pathRemap.unmappedRoots.join(", ") })}
					</p>
				)}
			</div>
		</AdminSection>
	);
}

export function RestorePreviewDialog({
	open,
	onOpenChange,
	fileName,
	previewMutation,
	onRestore,
	restorePending,
}: RestorePreviewDialogProps) {
	const [rows, setRows] = useState<RemapRow[]>([]);
	const issues = validateRemapRows(rows);
	const hasIssues = Object.values(issues).some((issue) => issue !== undefined);
	const pathRemap = remapFromRows(rows);
	const preview = previewMutation.data;
	const { mutate } = previewMutation;

	useEffect(() => {
		if (open && fileName !== "") mutate({ fileName });
	}, [open, fileName, mutate]);

	// A token is bound to the reviewed plan: changing the remap invalidates it.
	const changeRows = (next: (current: RemapRow[]) => RemapRow[]) => {
		setRows(next);
		previewMutation.reset();
	};

	const updateRow = (id: string, field: "from" | "to", value: string) => {
		changeRows((current) => current.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
	};

	const applyRestore = async (confirmToken: string) => {
		await onRestore(fileName, pathRemap, confirmToken);
		onOpenChange(false);
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!restorePending) onOpenChange(next);
			}}
		>
			<DialogContent size="3xl">
				<DialogHeader className="gap-1.5">
					<DialogTitle>{m.admin_database_restore_preview_title({ fileName })}</DialogTitle>
					<DialogDescription>{m.admin_database_restore_preview_description()}</DialogDescription>
				</DialogHeader>

				<div className="flex flex-col gap-4">
					<p className="text-warning flex items-start gap-2 text-xs" role="status">
						<AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
						<span>{m.admin_database_restore_warning()}</span>
					</p>
					{previewMutation.isPending && (
						<div className="flex flex-col gap-2" aria-busy="true">
							<Skeleton className="h-8" />
							<Skeleton className="h-32" />
						</div>
					)}
					{preview && <RestorePreviewDetails preview={preview} />}

					<AdminFormSection
						title={m.admin_database_restore_remap_title()}
						description={m.admin_database_restore_remap_description()}
						actions={
							<Button type="button" variant="outline" size="sm" onClick={() => changeRows((current) => [...current, newRemapRow()])}>
								<Plus className="size-3.5" aria-hidden="true" />
								{m.admin_database_restore_remap_add()}
							</Button>
						}
					>
						{rows.length === 0 ? (
							<p className="text-muted-foreground text-xs">{m.admin_database_restore_remap_empty()}</p>
						) : (
							<div className="flex flex-col gap-3">
								{rows.map((row, index) => {
									const issue = issues[row.id];
									return (
										<div key={row.id} className="border-border/60 flex flex-col gap-2 rounded-lg border p-3">
											<div className="flex items-center justify-between gap-2">
												<Label>{m.admin_database_restore_remap_row({ index: index + 1 })}</Label>
												<Button
													type="button"
													variant="destructive-ghost"
													size="icon-xs"
													onClick={() => changeRows((current) => current.filter((item) => item.id !== row.id))}
													aria-label={m.admin_database_restore_remap_remove({ index: index + 1 })}
												>
													<Trash2 className="size-3.5" aria-hidden="true" />
												</Button>
											</div>
											<div className="grid gap-2 sm:grid-cols-2">
												<div className="flex flex-col gap-1">
													<Label htmlFor={`remap-from-${row.id}`}>{m.admin_database_restore_remap_from()}</Label>
													<Input
														id={`remap-from-${row.id}`}
														value={row.from}
														onChange={(event) => updateRow(row.id, "from", event.target.value)}
														placeholder="/old/library"
														aria-invalid={issue !== undefined}
													/>
												</div>
												<div className="flex flex-col gap-1">
													<Label htmlFor={`remap-to-${row.id}`}>{m.admin_database_restore_remap_to()}</Label>
													<Input
														id={`remap-to-${row.id}`}
														value={row.to}
														onChange={(event) => updateRow(row.id, "to", event.target.value)}
														placeholder="/new/library"
														aria-invalid={issue !== undefined}
													/>
												</div>
											</div>
											{issue !== undefined && (
												<p role="alert" className="text-destructive text-xs">
													{ISSUE_LABEL[issue]()}
												</p>
											)}
										</div>
									);
								})}
							</div>
						)}

						<AsyncButton
							type="button"
							variant="outline"
							size="sm"
							className="w-fit"
							isPending={previewMutation.isPending}
							pendingLabel={m.admin_database_restore_previewing()}
							disabled={hasIssues}
							onClick={() => detach(previewMutation.mutateAsync({ fileName, pathRemap }))}
						>
							<RefreshCw className="size-3.5" aria-hidden="true" />
							{m.admin_database_restore_refresh_preview()}
						</AsyncButton>

						{hasIssues && <p className="text-destructive text-xs">{m.admin_database_restore_remap_invalid()}</p>}
					</AdminFormSection>

					{preview && (
						<p className="text-muted-foreground text-xs">
							{m.admin_database_restore_fingerprint_hint({ operationId: preview.operationId })}
						</p>
					)}
				</div>

				<DialogFooter className="gap-3 border-t sm:justify-between">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={restorePending}>
						{m.common_cancel()}
					</Button>
					<MaintenanceConfirmation
						className="w-full sm:w-80"
						confirmToken={preview?.confirmToken}
						disabled={restorePending || hasIssues}
						applyLabel={m.admin_database_restore()}
						onApply={async (confirmToken) => applyRestore(confirmToken)}
					/>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
