import { Download } from "lucide-react";
import { startTransition, useState } from "react";

import { type DownloadQuality, useDeleteDownload, useDownloadJobStatus, usePrepareDownload } from "@/client/hooks/use-downloads";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { DialogActions, JobStatusCard, QualityPicker } from "./offline-download-parts";

interface OfflineDownloadDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	mediaFileId: string;
	title?: string;
	fileName?: string;
}

export function OfflineDownloadDialog({ open, onOpenChange, mediaFileId, title, fileName }: OfflineDownloadDialogProps) {
	const [selectedQuality, setSelectedQuality] = useState<DownloadQuality>("720p-mobile");
	const [activeJobId, setActiveJobId] = useState<string | null>(null);

	const prepareMutation = usePrepareDownload();
	const deleteMutation = useDeleteDownload();
	const { data: jobStatus } = useDownloadJobStatus(activeJobId);

	// Reset the task state on close (Base UI calls onOpenChange(false) on every dismiss).
	const handleOpenChange = (nextOpen: boolean) => {
		if (!nextOpen) {
			setActiveJobId(null);
		}

		onOpenChange(nextOpen);
	};

	const handleStartPrepare = (): void => {
		startTransition(async () => {
			try {
				const job = await prepareMutation.mutateAsync({
					mediaFileId,
					quality: selectedQuality,
				});
				setActiveJobId(job.id);
				toast.success(m.components_offline_started_background(), {
					description: m.components_offline_close_window_note(),
				});
			} catch {
				// Toast handled by hook
			}
		});
	};

	const handleCancel = (): void => {
		startTransition(async () => {
			if (activeJobId) {
				// The delete hook reports a failure itself; the job then stays active.
				const cancelled = await deleteMutation.mutateAsync(activeJobId).then(
					() => true,
					() => false,
				);
				if (!cancelled) return;

				setActiveJobId(null);
				toast.success(m.components_download_cancelled());
			}
		});
	};

	const isProcessing = jobStatus?.status === "pending" || jobStatus?.status === "processing" || prepareMutation.isPending;
	const isCompleted = jobStatus?.status === "completed";
	const isFailed = jobStatus?.status === "failed";

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent size="xl">
				<DialogHeader>
					<div className="flex items-center gap-2">
						<div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg">
							<Download className="size-5" />
						</div>
						<div>
							<DialogTitle>{m.components_offline_heading()}</DialogTitle>
							<DialogDescription>
								{title ? m.components_preparing_file_for({ title }) : m.components_offline_convert_download()}
							</DialogDescription>
						</div>
					</div>
				</DialogHeader>

				{fileName && (
					<div className="border-border/60 bg-muted/30 text-muted-foreground truncate rounded-lg border px-3 py-2 font-mono text-xs">
						{m.components_offline_source_file({ fileName })}
					</div>
				)}

				{!activeJobId && (
					<div className="flex flex-col gap-3 py-2">
						<span className="text-muted-foreground text-xs font-semibold">{m.components_offline_select_quality()}</span>
						<QualityPicker selectedQuality={selectedQuality} onChange={setSelectedQuality} />
					</div>
				)}

				{activeJobId && (
					<div className="flex flex-col gap-4 py-4">
						<JobStatusCard
							jobStatus={jobStatus}
							activeJobId={activeJobId}
							selectedQuality={selectedQuality}
							isProcessing={isProcessing}
							isCompleted={isCompleted}
							isFailed={isFailed}
						/>
					</div>
				)}

				<DialogActions
					hasJob={activeJobId !== null}
					isProcessing={isProcessing}
					isCompleted={isCompleted}
					isPreparing={prepareMutation.isPending}
					onCancel={handleCancel}
					onClose={() => onOpenChange(false)}
					onStart={handleStartPrepare}
				/>
			</DialogContent>
		</Dialog>
	);
}
