import { History as HistoryIcon, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDetailsSeasonsView } from "@/client/hooks/use-metadata-queries";
import { useDeleteTitleHistory, useTitleHistory } from "@/client/hooks/use-title-history";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatDate } from "@/utils/format-utils";
import { DetailsAddViewingDialog } from "../components/details-add-viewing-dialog";
import { DetailsSection } from "../components/details-section";

export function DetailsHistory({ metadataId, isSeries }: { metadataId: string; isSeries: boolean }) {
	const history = useTitleHistory(metadataId);
	const view = useDetailsSeasonsView(metadataId);
	const removeViewing = useDeleteTitleHistory(metadataId);
	const [addOpen, setAddOpen] = useState(false);

	const firstPage = history.data?.pages[0];
	const rows = history.data?.pages.flatMap((page) => page.data) ?? [];
	const addButton = (
		<Button type="button" variant="outline" size="sm" onClick={() => setAddOpen(true)}>
			<Plus className="size-3.5" aria-hidden="true" />
			{m.web_title_history_add()}
		</Button>
	);

	if (history.isPending) {
		return (
			<DetailsSection title={m.user_history_heading()}>
				<AppLoadingState label={m.web_title_history_loading()} />
			</DetailsSection>
		);
	}

	if (history.isError || !firstPage) {
		return (
			<DetailsSection title={m.user_history_heading()}>
				<AppErrorState
					title={m.web_title_history_fetch_failed()}
					description={m.web_check_connection()}
					error={history.error}
					onRetry={() => detach(history.refetch())}
				/>
			</DetailsSection>
		);
	}

	return (
		<DetailsSection title={m.user_history_heading()} action={addButton}>
			<div className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-1 text-sm">
				<span>{m.web_title_history_play_count({ count: firstPage.playCount })}</span>
				{firstPage.firstPlayedAt && <span>{m.web_title_history_first_played({ date: formatDate(firstPage.firstPlayedAt) })}</span>}
				{firstPage.lastPlayedAt && <span>{m.web_title_history_last_played({ date: formatDate(firstPage.lastPlayedAt) })}</span>}
			</div>

			{rows.length === 0 ? (
				<AppEmptyState
					icon={HistoryIcon}
					title={m.web_title_history_empty()}
					description={m.web_title_history_empty_description()}
					action={
						<Button type="button" onClick={() => setAddOpen(true)}>
							{m.web_title_history_add()}
						</Button>
					}
				/>
			) : (
				<ol className="divide-border flex flex-col divide-y">
					{rows.map((entry) => (
						<li key={entry.id} className="flex items-center justify-between gap-3 py-3">
							<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
								<time dateTime={entry.watchedAt} className="text-sm font-medium">
									{formatDate(entry.watchedAt)}
								</time>
								{isSeries && entry.season != null && entry.episode != null && (
									<Badge variant="muted" size="sm">
										{m.user_history_season_episode({ season: entry.season, episode: entry.episode })}
									</Badge>
								)}
								{(entry.completed ?? entry.isFullWatch) && (
									<Badge variant="success" size="sm">
										{m.common_watched_badge()}
									</Badge>
								)}
								{entry.source === "event" && (
									<Badge tone="muted" variant="outline" size="sm">
										{m.web_title_history_source_event()}
									</Badge>
								)}
							</div>
							{entry.source === "history" && (
								<ConfirmAction
									title={m.web_title_history_remove_title()}
									description={m.web_title_history_remove_description()}
									confirmLabel={m.web_title_history_remove()}
									onConfirm={() => removeViewing.mutateAsync(entry.id)}
									trigger={
										<Button
											type="button"
											variant="ghost"
											size="icon"
											aria-label={m.web_title_history_remove_named({ date: formatDate(entry.watchedAt) })}
											title={m.web_title_history_remove()}
										>
											<Trash2 className="size-4" aria-hidden="true" />
										</Button>
									}
								/>
							)}
						</li>
					))}
				</ol>
			)}

			{history.hasNextPage && (
				<div className="flex justify-center">
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={history.isFetchingNextPage}
						onClick={() => detach(history.fetchNextPage())}
					>
						{history.isFetchingNextPage ? m.web_title_history_loading_more() : m.web_title_history_load_more()}
					</Button>
				</div>
			)}

			{addOpen && (
				<DetailsAddViewingDialog metadataId={metadataId} seasons={view.data?.seasons ?? []} open={addOpen} onOpenChange={setAddOpen} />
			)}
		</DetailsSection>
	);
}
