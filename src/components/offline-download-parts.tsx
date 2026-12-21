import type { DownloadJob } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowRight, Check, Download, Sparkles, Trash2 } from "lucide-react";

import type { DownloadQuality } from "@/client/hooks/use-downloads";
import { getDownloadFileUrl } from "@/client/hooks/use-downloads";
import { useMeNavigation } from "@/client/hooks/use-viewer";
import { SelectableLabelCard } from "@/components/selectable-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { DialogFooter } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";
import { translateCode } from "@/utils/translate-error";
import { isNavigationEntryVisible } from "@/utils/viewer-navigation";

import { PROFILES } from "./offline-download-profiles";

export function QualityPicker({
	selectedQuality,
	onChange,
}: {
	selectedQuality: DownloadQuality;
	onChange: (value: DownloadQuality) => void;
}) {
	return (
		<RadioGroup
			value={selectedQuality}
			onValueChange={(value) => {
				const selected = PROFILES.find((profile) => profile.id === value);
				if (selected) onChange(selected.id);
			}}
			className="grid gap-2.5"
		>
			{PROFILES.map((opt) => {
				const Icon = opt.icon;
				const isSelected = selectedQuality === opt.id;

				return (
					<SelectableLabelCard
						key={opt.id}
						htmlFor={`quality-${opt.id}`}
						selected={isSelected}
						contentClassName="flex items-start gap-3 p-3.5"
					>
						<div
							className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", {
								"bg-primary text-primary-foreground": isSelected,
								"bg-muted text-muted-foreground": !isSelected,
							})}
						>
							<Icon className="size-4" />
						</div>
						<div className="flex flex-1 flex-col gap-0.5">
							<div className="flex items-center gap-2">
								<span className="text-foreground text-sm font-bold">{opt.label}</span>
								{opt.recommended && (
									<Badge weight="semibold" variant="secondary" size="sm">
										<Sparkles className="text-primary size-3" />
										{m.components_offline_recommended()}
									</Badge>
								)}
							</div>
							<span className="text-muted-foreground font-mono text-xs">{opt.resolution}</span>
							<span className="text-muted-foreground/80 text-xs">{opt.description}</span>
						</div>
						<RadioGroupItem value={opt.id} id={`quality-${opt.id}`} className="mt-1" />
					</SelectableLabelCard>
				);
			})}
		</RadioGroup>
	);
}

export function JobStatusCard({
	jobStatus,
	activeJobId,
	selectedQuality,
	isProcessing,
	isCompleted,
	isFailed,
}: {
	jobStatus: DownloadJob | null | undefined;
	activeJobId: string;
	selectedQuality: DownloadQuality;
	isProcessing: boolean;
	isCompleted: boolean;
	isFailed: boolean;
}) {
	return (
		<Card variant="muted" padding="roomy" className="items-center justify-center gap-3 text-center">
			{isProcessing && (
				<>
					<div className="bg-primary/10 text-primary relative flex size-14 items-center justify-center rounded-full">
						<Spinner size="xl" />
					</div>
					<div className="flex flex-col gap-1">
						<span className="text-foreground text-base font-bold">{m.components_offline_in_progress()}</span>
						<span className="text-muted-foreground text-xs">
							{m.components_offline_server_transcoding_desc({ profile: jobStatus?.quality ?? selectedQuality })}
						</span>
					</div>
					<div className="w-full max-w-md">
						<Progress value={jobStatus?.progressPercent ?? 1} aria-label={m.common_progress()} className="w-full gap-1.5">
							<div className="text-muted-foreground flex w-full justify-between gap-1 text-xs font-medium">
								<span>{jobStatus?.status === "processing" ? m.common_processing() : m.common_queued_ellipsis()}</span>
								<span className="text-primary font-bold">
									{jobStatus?.progressPercent ? `${Math.round(jobStatus.progressPercent)}%` : ""}
								</span>
							</div>
						</Progress>
					</div>
					<p className="text-muted-foreground mt-2 text-xs">{m.components_offline_close_window_note()}</p>
				</>
			)}

			{isCompleted && (
				<>
					<div className="bg-success/10 text-success flex size-14 items-center justify-center rounded-full">
						<Check className="size-7" />
					</div>
					<div className="flex flex-col gap-1">
						<span className="text-success text-base font-bold">{m.components_offline_ready()}</span>
						<span className="text-muted-foreground text-xs">
							{jobStatus?.fileName}
							{jobStatus?.sizeBytes ? ` • ${formatFileSize(jobStatus.sizeBytes)}` : ""}
						</span>
					</div>
					<div className="mt-2 flex flex-wrap justify-center gap-2">
						<a
							href={getDownloadFileUrl(activeJobId)}
							download={jobStatus?.fileName ?? "video.mp4"}
							className={cn(buttonVariants({ size: "sm" }), "gap-2 font-bold shadow-md")}
						>
							<Download className="size-4" />
							{m.components_offline_download_mp4()}
						</a>
					</div>
				</>
			)}

			{isFailed && (
				<>
					<div className="bg-destructive/10 text-destructive flex size-14 items-center justify-center rounded-full">
						<Trash2 className="size-7" />
					</div>
					<div className="flex flex-col gap-1">
						<span className="text-destructive text-base font-bold">{m.components_offline_transcode_error()}</span>
						<span className="text-muted-foreground text-xs">
							{translateCode(jobStatus?.errorCode, m.components_offline_unexpected_ffmpeg_error())}
						</span>
					</div>
				</>
			)}
		</Card>
	);
}

export function DialogActions({
	hasJob,
	isProcessing,
	isCompleted,
	isPreparing,
	onCancel,
	onClose,
	onStart,
}: {
	hasJob: boolean;
	isProcessing: boolean;
	isCompleted: boolean;
	isPreparing: boolean;
	onCancel: () => void;
	onClose: () => void;
	onStart: () => void;
}) {
	const { navigation } = useMeNavigation();
	const downloadsVisible = isNavigationEntryVisible(navigation, "user", "downloads");

	return (
		<DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
			{hasJob ? (
				<>
					<div className="flex items-center gap-2">
						{isProcessing && (
							<Button variant="destructive-ghost" size="sm" onClick={onCancel}>
								{m.components_offline_cancel_job()}
							</Button>
						)}
						{downloadsVisible && (
							<Button variant="outline" size="sm" nativeButton={false} render={<Link to={"/downloads"} />} onClick={onClose}>
								<span>{m.components_offline_open_download_list()}</span>
								<ArrowRight className="size-3.5" />
							</Button>
						)}
					</div>
					<Button variant="default" size="sm" onClick={onClose}>
						{isCompleted ? m.components_offline_done() : m.components_offline_close_window()}
					</Button>
				</>
			) : (
				<>
					<Button variant="ghost" onClick={onClose}>
						{m.common_cancel()}
					</Button>
					<Button onClick={onStart} disabled={isPreparing}>
						{isPreparing ? <Spinner size="default" /> : <Download data-icon="inline-start" className="size-4" aria-hidden="true" />}
						{m.components_offline_start_preparation()}
					</Button>
				</>
			)}
		</DialogFooter>
	);
}
