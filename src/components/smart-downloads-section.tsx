import { Sparkles } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { DownloadQuality } from "@/client/hooks/use-downloads";
import { useQueueSmartDownloads, useSmartDownloadPlan } from "@/client/hooks/use-downloads";
import { useViewer } from "@/client/hooks/use-viewer";
import { AppEmptyState } from "@/components/app-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { translateError } from "@/utils/translate-error";

const QUALITY_OPTIONS: Array<{ value: DownloadQuality; label: () => string }> = [
	{ value: "720p-mobile", label: () => m.user_downloads_smart_quality_mobile() },
	{ value: "1080p-high", label: () => m.user_downloads_smart_quality_high() },
	{ value: "480p-low", label: () => m.user_downloads_smart_quality_saver() },
	{ value: "original", label: () => m.user_downloads_smart_quality_original() },
];

const WINDOW_OPTIONS = [1, 3, 5, 10] as const;

function parseQuality(value: string | null): DownloadQuality {
	return QUALITY_OPTIONS.find((option) => option.value === value)?.value ?? "720p-mobile";
}

function parseWindow(value: string | null): number {
	return WINDOW_OPTIONS.find((option) => String(option) === value) ?? 3;
}

/** The plan, selection and episode order all come from the server; this section only displays and starts it. */
export function SmartDownloadsSection({ metadataId }: { metadataId: string }) {
	const [quality, setQuality] = useState<DownloadQuality>("720p-mobile");
	const [limit, setLimit] = useState<number>(3);
	// Same reading as the other download surfaces: only an explicit `false` from the server turns downloads off.
	const { capabilities } = useViewer();
	const downloadsEnabled = capabilities.downloads !== false;
	const { data: plan, isLoading, isError, error, refetch } = useSmartDownloadPlan(metadataId, limit, downloadsEnabled);
	const queueMutation = useQueueSmartDownloads();

	const start = async () => {
		try {
			await queueMutation.mutateAsync({ metadataId, quality, limit });
		} catch {
			// Toast is handled by the hook.
		}
	};

	if (!downloadsEnabled) return null;

	const headingId = `smart-downloads-${metadataId}`;
	let planView: ReactNode = null;

	if (isLoading) planView = <Skeleton className="h-12 w-full" />;
	else if (isError && plan === undefined)
		planView = (
			<div role="alert" className="flex flex-wrap items-center gap-3">
				<p className="text-destructive text-xs">{translateError(error, m.user_downloads_smart_error())}</p>
				<Button variant="outline" size="sm" className="min-h-10" onClick={() => detach(refetch())}>
					{m.user_downloads_smart_retry()}
				</Button>
			</div>
		);
	else if (plan?.queue.length === 0) {
		const noEpisodes = plan.total === 0;
		planView = (
			<AppEmptyState
				title={noEpisodes ? m.user_downloads_smart_no_episodes() : m.user_downloads_smart_all_downloaded()}
				description={noEpisodes ? undefined : m.user_downloads_smart_all_downloaded_note()}
			/>
		);
	} else if (plan) {
		const actionLabel = plan.downloaded > 0 ? m.user_downloads_smart_continue() : m.user_downloads_smart_start();
		planView = (
			<>
				<p className="text-sm font-semibold" aria-live="polite">
					{m.user_downloads_smart_progress({
						progress: plan.progress,
						downloaded: plan.downloaded,
						total: plan.total,
					})}
				</p>
				<ul className="text-muted-foreground flex flex-wrap gap-2 text-xs">
					{plan.queue.map((episode) => (
						<li key={episode.episodeId}>
							<Badge size="sm" variant="outline" font="mono">
								{m.user_downloads_smart_episode({ season: episode.seasonNumber, episode: episode.episodeNumber })}
							</Badge>
						</li>
					))}
				</ul>
				<Button size="sm" className="min-h-10 self-start" disabled={queueMutation.isPending} onClick={() => detach(start())}>
					{actionLabel}
				</Button>
			</>
		);
	}

	return (
		<Card variant="subtle" padding="none">
			<section className="flex flex-col gap-3 p-4" aria-labelledby={headingId}>
				<div className="flex items-center gap-2">
					<Sparkles className="text-muted-foreground size-4" aria-hidden="true" />
					<h2 id={headingId} className="text-sm font-bold">
						{m.user_downloads_smart_title()}
					</h2>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Select value={quality} onValueChange={(value) => setQuality(parseQuality(value))}>
						<SelectTrigger aria-label={m.user_downloads_smart_quality()} density="compact" className="w-40">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{QUALITY_OPTIONS.map((option) => (
								<SelectItem key={option.value} value={option.value}>
									{option.label()}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Select value={String(limit)} onValueChange={(value) => setLimit(parseWindow(value))}>
						<SelectTrigger aria-label={m.user_downloads_smart_window()} density="compact" className="w-32">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{WINDOW_OPTIONS.map((option) => (
								<SelectItem key={option} value={String(option)}>
									{m.user_downloads_smart_window_count({ count: option })}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Badge size="sm" variant="secondary">
						{m.user_downloads_smart_window_count({ count: limit })}
					</Badge>
				</div>

				{planView}
			</section>
		</Card>
	);
}
