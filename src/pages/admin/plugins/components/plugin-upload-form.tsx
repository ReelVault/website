import { cn } from "cn";
import { Upload, X } from "lucide-react";
import type { DragEvent } from "react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";

import { PLUGIN_ARCHIVE_EXTENSIONS, PLUGIN_ARCHIVE_MAX_BYTES, pluginArchiveFileError } from "./plugin-upload-file";

interface PluginUploadFormProps {
	/** Starts the upload queue for the picked/dropped files. */
	onInstall: (files: File[]) => void;
	isBusy: boolean;
	/** Shown when the form is embedded in a page with an existing back link. */
	onCancel?: () => void;
}

/**
 * Archive picker shared by the admin upload page and the first-run setup step.
 * Files are only checked by extension here; the server-side archive check happens
 * in the upload queue when the user confirms the install.
 */
export function PluginUploadForm({ onInstall, isBusy, onCancel }: PluginUploadFormProps) {
	const [selectedFiles, setSelectedFiles] = useState<Array<{ id: string; file: File }>>([]);
	const [skipped, setSkipped] = useState({ type: 0, size: 0 });
	const [isDragging, setIsDragging] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);

	const addFiles = (incoming: FileList | File[]) => {
		const accepted: Array<{ id: string; file: File }> = [];
		let skippedType = 0;
		let skippedSize = 0;
		for (const file of incoming) {
			const error = pluginArchiveFileError(file);
			if (error === null) accepted.push({ id: `${file.name}-${file.size}-${Date.now()}-${accepted.length}`, file });
			else if (error === "size") skippedSize += 1;
			else skippedType += 1;
		}

		if (accepted.length > 0) setSelectedFiles((previous) => [...previous, ...accepted]);

		setSkipped((previous) => ({ type: previous.type + skippedType, size: previous.size + skippedSize }));
	};

	const reset = () => {
		setSelectedFiles([]);
		setSkipped({ type: 0, size: 0 });
		setIsDragging(false);
	};

	const removeFile = (id: string) => {
		setSelectedFiles((previous) => previous.filter((entry) => entry.id !== id));
	};

	const handleInstall = () => {
		if (selectedFiles.length === 0 || isBusy) return;

		onInstall(selectedFiles.map((entry) => entry.file));
		reset();
	};

	const handleDragLeave = (event: DragEvent<HTMLButtonElement>) => {
		event.preventDefault();
		// Moving across the dropzone's own children also fires dragleave — only
		// clear the highlight when the pointer truly left the zone.
		if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;

		setIsDragging(false);
	};

	return (
		<form
			className="flex flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault();
				handleInstall();
			}}
		>
			<div className="flex flex-col items-center gap-3">
				<button
					type="button"
					className={cn(
						"flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition-colors",
						isDragging ? "border-primary bg-primary/10" : "border-border hover:border-primary/50 hover:bg-muted/40",
					)}
					onClick={() => inputRef.current?.click()}
					onDragOver={(event) => {
						event.preventDefault();
						setIsDragging(true);
					}}
					onDragLeave={handleDragLeave}
					onDrop={(event) => {
						event.preventDefault();
						setIsDragging(false);
						if (event.dataTransfer.files.length > 0) addFiles(event.dataTransfer.files);
					}}
				>
					<Upload className={cn("text-muted-foreground size-8", { "text-primary": isDragging })} aria-hidden="true" />
					<span className="text-foreground text-sm font-medium">{m.admin_plugins_upload_dropzone()}</span>
					<span className="text-muted-foreground text-xs">{m.admin_plugins_upload_dropzone_or()}</span>
				</button>
				<input
					ref={inputRef}
					type="file"
					multiple
					accept={PLUGIN_ARCHIVE_EXTENSIONS.join(",")}
					aria-label={m.admin_plugins_upload_dropzone()}
					className="sr-only"
					onChange={(event) => {
						// Copy the live FileList before the reset clears it in place.
						const selected = event.target.files ? [...event.target.files] : [];
						event.target.value = "";
						if (selected.length > 0) addFiles(selected);
					}}
				/>
			</div>

			{skipped.type > 0 && (
				<p role="alert" className="text-destructive text-xs">
					{m.admin_plugins_upload_unsupported_skipped({ count: skipped.type })}
				</p>
			)}
			{skipped.size > 0 && (
				<p role="alert" className="text-destructive text-xs">
					{m.admin_plugins_upload_too_large_skipped({ count: skipped.size, max: PLUGIN_ARCHIVE_MAX_BYTES / (1024 * 1024) })}
				</p>
			)}

			{selectedFiles.length > 0 && (
				<div className="flex flex-col gap-2">
					<span className="text-foreground text-sm font-semibold">
						{m.admin_plugins_upload_selected_title({ count: selectedFiles.length })}
					</span>
					{selectedFiles.map((entry) => (
						<div key={entry.id} className="bg-muted/30 flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
							<span className="min-w-0 flex-1 truncate text-sm" title={entry.file.name}>
								{entry.file.name}
							</span>
							<span className="text-muted-foreground shrink-0 font-mono text-xs">{formatFileSize(entry.file.size)}</span>
							<Button type="button" variant="ghost" size="icon-sm" aria-label={m.common_delete()} onClick={() => removeFile(entry.id)}>
								<X className="size-4" />
							</Button>
						</div>
					))}
				</div>
			)}

			<AdminStickyActions>
				{onCancel !== undefined && (
					<Button type="button" variant="outline" onClick={onCancel}>
						{m.common_cancel()}
					</Button>
				)}
				<Button type="submit" disabled={selectedFiles.length === 0 || isBusy}>
					<Upload className="size-4" aria-hidden="true" />
					{m.admin_plugins_catalog_install()}
				</Button>
			</AdminStickyActions>
		</form>
	);
}
