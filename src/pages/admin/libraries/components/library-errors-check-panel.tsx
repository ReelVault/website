import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useLibraryErrorsCheckStatus } from "@/client/hooks/use-libraries";
import { Button } from "@/components/ui/button";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

/** Most problematic files the panel lists; the summary still counts all of them. */
const LISTED_FILE_LIMIT = 200;
/** Longest FFmpeg message shown per file; the full text stays in the stored check result. */
const MESSAGE_PREVIEW_LENGTH = 300;

/** The result of a queued FFmpeg error check: progress while it runs, then the files it found problems in. */
export function LibraryErrorsCheckPanel({ operationId, onClose }: { operationId: string; onClose: () => void }) {
	const statusQuery = useLibraryErrorsCheckStatus(operationId);
	const status = statusQuery.data;
	const result = status?.result ?? null;
	// A failed status request (polling stops after repeated failures) is a failed check, not a running one.
	const isRunning = !statusQuery.isError && (!status || status.status === "pending" || status.status === "running");

	let content: ReactNode;
	if (isRunning) {
		content = (
			<p className="text-muted-foreground text-sm">
				{m.admin_libraries_errors_running({ percent: Math.round(status?.progressPercent ?? 0) })}
			</p>
		);
	} else if (result) {
		const listedFiles = result.problematicFiles.slice(0, LISTED_FILE_LIMIT);
		content = (
			<div className="flex flex-col gap-4">
				<p className="text-sm">
					{m.admin_libraries_errors_summary({
						scanned: result.scannedFiles,
						clean: result.cleanFiles,
						problematic: result.problematicFiles.length,
					})}
				</p>
				{result.problematicFiles.length === 0 ? (
					<p className="text-muted-foreground text-sm">{m.admin_libraries_errors_none()}</p>
				) : (
					<ul className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
						{listedFiles.map((file) => (
							<li key={file.filePath} className="border-border flex flex-col gap-1 rounded-lg border p-3">
								<span className="font-mono text-xs break-all">{file.filePath}</span>
								<span className="text-muted-foreground text-xs break-words whitespace-pre-wrap">
									{file.errors.slice(0, MESSAGE_PREVIEW_LENGTH)}
								</span>
							</li>
						))}
					</ul>
				)}
				{result.problematicFiles.length > LISTED_FILE_LIMIT && (
					<p className="text-muted-foreground text-xs">{m.admin_libraries_errors_truncated({ count: LISTED_FILE_LIMIT })}</p>
				)}
			</div>
		);
	} else {
		content = <p className="text-muted-foreground text-sm">{m.admin_libraries_errors_failed()}</p>;
	}

	return (
		<AdminSection
			title={m.admin_libraries_errors_title()}
			description={m.admin_libraries_errors_description()}
			actions={
				<Button tone="muted" variant="ghost" size="sm" onClick={onClose}>
					<X className="size-3.5" aria-hidden="true" />
					{m.common_close()}
				</Button>
			}
		>
			{content}
		</AdminSection>
	);
}
