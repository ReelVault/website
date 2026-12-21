import type { DownloadsListItem } from "@reelvault/sdk/client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";

import { DownloadCardSurface } from "./download-card-surface";

/** Active download card (1.5 s polling comes from the page — here it is presentation only). */
export function ActiveDownloadCard({ job, onDelete }: { job: DownloadsListItem; onDelete: (jobId: string) => void }) {
	const jobLabel = job.title ?? job.fileName ?? job.id;

	return (
		<DownloadCardSurface tone="active">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex min-w-0 items-center gap-3.5">
					<div className="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-xl">
						<Spinner size="lg" />
					</div>
					<div className="min-w-0">
						<div className="flex flex-wrap items-center gap-2">
							<h2 className="font-heading text-foreground truncate text-sm font-bold">{job.title}</h2>
							<Badge size="sm" variant="secondary" font="mono">
								{job.quality}
							</Badge>
						</div>
						<p className="text-muted-foreground text-xs">
							{job.status === "processing" ? m.user_transcoding_in_progress_dots() : m.user_queued_in_queue()}
						</p>
						{job.episodeTitle && <p className="text-muted-foreground text-xs">{job.episodeTitle}</p>}
					</div>
				</div>

				<div className="flex shrink-0 items-center gap-2">
					<Button
						variant="destructive-ghost"
						size="sm"
						onClick={() => onDelete(job.id)}
						aria-label={m.user_downloads_cancel_named({ title: jobLabel })}
					>
						{m.common_cancel()}
					</Button>
				</div>
			</div>

			<div className="flex flex-col gap-1.5">
				<div
					className="bg-muted h-2 w-full overflow-hidden rounded-full"
					role="progressbar"
					aria-label={m.user_progress_ffmpeg()}
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={Math.round(job.progressPercent)}
				>
					<div className="bg-primary h-full transition-[width] duration-500" style={{ width: `${Math.max(job.progressPercent, 2)}%` }} />
				</div>
				<div className="text-muted-foreground flex justify-between text-xs tabular-nums">
					<span>{m.user_progress_ffmpeg()}</span>
					<span>{m.common_percent_value({ value: Math.round(job.progressPercent) })}</span>
				</div>
			</div>
		</DownloadCardSurface>
	);
}
