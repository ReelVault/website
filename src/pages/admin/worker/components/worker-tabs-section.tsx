import type { WorkerOperation } from "@reelvault/sdk";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarClock, History, ListTree } from "lucide-react";
import { lazy, Suspense, useState } from "react";

import { useAdminActiveOperations } from "@/client/hooks/use-admin-jobs";
import { useWorkerStats } from "@/client/hooks/use-worker-stats";
import { adminKeys } from "@/client/utils/query-keys";
import { AppLoadingState } from "@/components/app-states";
import { Badge } from "@/components/ui/badge";
import { detach } from "@/lib/detach";
import { AdminTabs } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { WORKER_TABS, type WorkerTab } from "@/routes/admin/worker";

import { WorkerScheduledTasksTab } from "./worker-scheduled-tasks-tab";

// The inspect panel (jobs table, filters, pagination) mounts only for a
// selected operation instead of riding in the scheduled tab's chunk.
const LazyWorkerOperationPanel = lazy(async () => {
	const mod = await import("./worker-operation-panel");

	return { default: mod.WorkerOperationPanel };
});

// Activity and history load on first tab open — they pull the operation cards,
// processes view and dialogs with them.
const LazyWorkerActivityTab = lazy(async () => {
	const mod = await import("./worker-activity-tab");

	return { default: mod.WorkerActivityTab };
});

const LazyWorkerHistoryTab = lazy(async () => {
	const mod = await import("./worker-history-tab");

	return { default: mod.WorkerHistoryTab };
});

// Module-level warmers (player-chrome precedent) so trigger hover/focus can
// fetch+parse the tab chunk before the click lands.
const preloadWorkerActivityTab = () => import("./worker-activity-tab");
const preloadWorkerHistoryTab = () => import("./worker-history-tab");

const TAB_FALLBACK = <AppLoadingState />;

/**
 * URL-driven top-level tabs (scheduled / activity / history). Owns the shared
 * workers subscription for tab badges and the single inline operation-inspect
 * panel both tabs can open.
 */
export function WorkerTabsSection({
	tab,
	onTabChange,
	autoRefresh,
}: {
	tab: WorkerTab;
	onTabChange: (tab: WorkerTab) => void;
	autoRefresh: boolean;
}) {
	const queryClient = useQueryClient();
	const statsQuery = useWorkerStats(autoRefresh);
	const tasks = statsQuery.data ?? [];
	const activeOperationsQuery = useAdminActiveOperations(autoRefresh);
	const activeOperations = activeOperationsQuery.data?.data ?? [];
	// The list holds one page, so the badges count every active operation.
	const activeOperationsTotal = activeOperationsQuery.data?.total ?? 0;

	const [inspectingOperation, setInspectingOperation] = useState<WorkerOperation | null>(null);
	const workerTimeouts = new Map<string, number>();
	if (inspectingOperation) {
		for (const worker of tasks) {
			workerTimeouts.set(worker.id, worker.timeoutMs);
		}
	}

	return (
		<div className="flex flex-col gap-6">
			<AdminTabs
				ariaLabel={m.admin_workers_tabs_aria()}
				value={tab}
				onValueChange={(value) => {
					const next = WORKER_TABS.find((candidate) => candidate === value);
					if (next !== undefined) onTabChange(next);
				}}
				items={[
					{
						value: "scheduled",
						label: m.admin_workers_scheduled_tab(),
						icon: CalendarClock,
						badge: (
							<Badge variant="secondary" font="mono" size="count">
								{tasks.length}
							</Badge>
						),
					},
					{
						value: "activity",
						label: m.admin_workers_activity_tab(),
						icon: ListTree,
						onIntent: () => detach(preloadWorkerActivityTab()),
						badge: (
							<Badge variant={activeOperationsTotal > 0 ? "default" : "secondary"} font="mono" size="count">
								{activeOperationsTotal}
							</Badge>
						),
					},
					{
						value: "history",
						label: m.admin_workers_history_tab(),
						icon: History,
						onIntent: () => detach(preloadWorkerHistoryTab()),
					},
				]}
			/>

			{tab === "scheduled" && (
				<div className="flex flex-col gap-6">
					<WorkerScheduledTasksTab
						autoRefresh={autoRefresh}
						tasks={tasks}
						isLoading={statsQuery.isLoading}
						isError={statsQuery.isError}
						hasData={statsQuery.data !== undefined}
						onRetry={() => detach(statsQuery.refetch())}
						activeOperations={activeOperations}
					/>
				</div>
			)}

			{tab === "activity" && (
				<Suspense fallback={TAB_FALLBACK}>
					<LazyWorkerActivityTab
						autoRefresh={autoRefresh}
						activeOperations={activeOperations}
						activeStatus={{
							isLoading: activeOperationsQuery.isLoading,
							isError: activeOperationsQuery.isError,
							hasData: activeOperationsQuery.data !== undefined,
							onRetry: () => detach(activeOperationsQuery.refetch()),
						}}
						activeTotal={activeOperationsTotal}
						onInspect={setInspectingOperation}
					/>
				</Suspense>
			)}

			{tab === "history" && (
				<Suspense fallback={TAB_FALLBACK}>
					<LazyWorkerHistoryTab autoRefresh={autoRefresh} onInspect={setInspectingOperation} />
				</Suspense>
			)}

			{inspectingOperation && (
				<Suspense fallback={null}>
					<LazyWorkerOperationPanel
						// A new operation starts on page 1 with no filters or expanded rows.
						key={inspectingOperation.id}
						operation={inspectingOperation}
						workerTimeouts={workerTimeouts}
						isOpen
						onClose={() => setInspectingOperation(null)}
						onRefresh={() => {
							detach(queryClient.invalidateQueries({ queryKey: adminKeys.workerOperations() }));
						}}
					/>
				</Suspense>
			)}
		</div>
	);
}
