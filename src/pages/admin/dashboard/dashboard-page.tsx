import { lazy, Suspense } from "react";

import { useAdminStats } from "@/client/hooks/use-admin-stats";
import { useAdminLibraries } from "@/client/hooks/use-libraries";
import { AppErrorState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { DashboardHeader } from "./components/dashboard-header";
import { DashboardKpiStats } from "./components/dashboard-kpi-stats";
import { DashboardServerResources } from "./components/dashboard-server-resources";
import { DashboardStorageBreakdown } from "./components/dashboard-storage-breakdown";

const DashboardWorkerQueue = lazy(async () => {
	const mod = await import("./components/dashboard-worker-queue");

	return { default: mod.DashboardWorkerQueue };
});
const DashboardAuditFeed = lazy(async () => {
	const mod = await import("./components/dashboard-audit-feed");

	return { default: mod.DashboardAuditFeed };
});
const DashboardErrorLogs = lazy(async () => {
	const mod = await import("./components/dashboard-error-logs");

	return { default: mod.DashboardErrorLogs };
});

const KPI_SKELETON_KEYS = ["one", "two", "three", "four"] as const;

function SectionError({ error, onRetry }: { error: Error; onRetry: () => void }) {
	return <AppErrorState title={m.admin_dashboard_failed_to_fetch_data()} error={error} onRetry={onRetry} />;
}

function DashboardHeaderGate() {
	const librariesQuery = useAdminLibraries();

	if (librariesQuery.error && !librariesQuery.hasData) {
		return <SectionError error={librariesQuery.error} onRetry={() => detach(librariesQuery.refetch())} />;
	}
	if (librariesQuery.isLoading) {
		return <Skeleton className="h-16 w-full" />;
	}

	return <DashboardHeader libraries={librariesQuery.libraries} />;
}

function DashboardKpiGate() {
	const statsQuery = useAdminStats();

	if (statsQuery.error && statsQuery.data === undefined) {
		return <SectionError error={statsQuery.error} onRetry={() => detach(statsQuery.refetch())} />;
	}
	if (statsQuery.isPending) {
		return (
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
				{KPI_SKELETON_KEYS.map((key) => (
					<Skeleton key={key} className="h-28 w-full" />
				))}
			</div>
		);
	}

	const stats = statsQuery.data;

	return (
		<DashboardKpiStats
			stats={stats}
			totalMediaSize={stats.media?.totalSize ?? 0}
			activeJobs={stats.workers?.active ?? 0}
			waitingJobs={stats.workers?.waiting ?? 0}
			failedJobs={stats.workers?.failed ?? 0}
		/>
	);
}

function DashboardResourcesGate() {
	const statsQuery = useAdminStats();

	if (statsQuery.error && statsQuery.data === undefined) {
		return <SectionError error={statsQuery.error} onRetry={() => detach(statsQuery.refetch())} />;
	}
	if (statsQuery.isPending) {
		return <Skeleton className="h-64 w-full" aria-busy="true" />;
	}

	return <DashboardServerResources stats={statsQuery.data} />;
}

function DashboardStorageGate() {
	const librariesQuery = useAdminLibraries();
	const statsQuery = useAdminStats();
	const error =
		(librariesQuery.error && !librariesQuery.hasData ? librariesQuery.error : null) ??
		(statsQuery.error && statsQuery.data === undefined ? statsQuery.error : null);

	if (error) {
		return <SectionError error={error} onRetry={() => detach(Promise.all([librariesQuery.refetch(), statsQuery.refetch()]))} />;
	}
	if (librariesQuery.isLoading || statsQuery.isPending) {
		return <Skeleton className="h-64 w-full" aria-busy="true" />;
	}

	return <DashboardStorageBreakdown libraries={librariesQuery.libraries} totalMediaSize={statsQuery.data?.media?.totalSize ?? 0} />;
}

export default function AdminDashboardPage() {
	return (
		<div className="flex flex-col gap-6">
			<DashboardHeaderGate />

			<DashboardKpiGate />

			<div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
				<DashboardResourcesGate />

				<DashboardStorageGate />
			</div>

			<LazyRender minHeight={320} rootMargin="400px 0px" className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
				{() => (
					<>
						<Suspense fallback={<Skeleton className="h-64 w-full" />}>
							<DashboardWorkerQueue />
						</Suspense>
						<Suspense fallback={<Skeleton className="h-64 w-full" />}>
							<DashboardAuditFeed />
						</Suspense>
						<Suspense fallback={<Skeleton className="h-64 w-full" />}>
							<DashboardErrorLogs />
						</Suspense>
					</>
				)}
			</LazyRender>
		</div>
	);
}
