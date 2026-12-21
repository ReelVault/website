import { History, Trash2 } from "lucide-react";

import { useWatchedHistory } from "@/client/hooks/use-watched-history";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { LazyRender } from "@/components/lazy-render";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { UserPageHeader, UserSectionTitle } from "../components/user-ui";
import { HistoryCard } from "./components/history-card";
import { HistoryExportSection } from "./components/history-export-section";
import { HistorySkeleton } from "./components/history-skeleton";

export default function HistoryPage() {
	const { history, total, hasData, isLoading, error, refetch, hasNextPage, isFetchingNextPage, fetchNextPage, clearHistory, isClearing } =
		useWatchedHistory();

	if (isLoading) {
		return (
			<div className="flex flex-col gap-10">
				<UserPageHeader title={m.user_history_heading()} description={m.user_history_description()} />
				<HistorySkeleton />
			</div>
		);
	}

	if (error && !hasData) {
		return (
			<div className="flex flex-col gap-10">
				<UserPageHeader title={m.user_history_heading()} description={m.user_history_description()} />
				<AppErrorState
					title={m.user_history_fetch_failed()}
					description={m.web_check_connection()}
					error={error}
					onRetry={() => detach(refetch())}
				/>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-10">
			<UserPageHeader
				title={m.user_history_heading()}
				description={m.user_history_description()}
				action={
					history.length > 0 && (
						<ConfirmAction
							trigger={
								<Button type="button" variant="outline" className="min-h-11" disabled={isClearing}>
									<Trash2 className="size-4" aria-hidden="true" /> {m.admin_worker_clear_history()}
								</Button>
							}
							title={m.user_clear_watch_history()}
							description={m.user_history_entries_deleted_notice()}
							confirmLabel={m.admin_worker_clear_history()}
							onConfirm={() => clearHistory()}
						/>
					)
				}
			/>

			<HistoryExportSection />

			{history.length === 0 ? (
				<AppEmptyState
					className="min-h-[40vh]"
					icon={History}
					title={m.user_history_empty_heading()}
					description={m.user_history_empty_desc()}
				/>
			) : (
				<section>
					<UserSectionTitle title={m.user_last_watch()} description={m.user_history_count({ count: total })} />
					<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
						{history.map((item) => (
							<LazyRender key={item.id} minHeight={176} rootMargin="350px 0px">
								{() => <HistoryCard item={item} />}
							</LazyRender>
						))}
					</div>
					{hasNextPage && (
						<div className="mt-6 flex justify-center">
							<Button type="button" variant="outline" disabled={isFetchingNextPage} onClick={() => detach(fetchNextPage())}>
								{isFetchingNextPage ? <Spinner /> : null}
								{m.user_history_load_more()}
							</Button>
						</div>
					)}
				</section>
			)}
		</div>
	);
}
