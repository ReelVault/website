import { useAdminStats } from "@/client/hooks/use-admin-stats";
import { useAdminLibraries } from "@/client/hooks/use-libraries";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { DashboardAuditFeed } from "./components/dashboard-audit-feed";
import { DashboardErrorLogs } from "./components/dashboard-error-logs";
import { DashboardHeader } from "./components/dashboard-header";
import { DashboardKpiStats } from "./components/dashboard-kpi-stats";
import { DashboardServerResources } from "./components/dashboard-server-resources";
import { DashboardStorageBreakdown } from "./components/dashboard-storage-breakdown";
import { DashboardWorkerQueue } from "./components/dashboard-worker-queue";

export default function AdminDashboardPage() {
	const statsQuery = useAdminStats();
	const librariesQuery = useAdminLibraries();
	const stats = statsQuery.data;
	const libraries = librariesQuery.libraries;

	const error = statsQuery.error ?? librariesQuery.error;
	if (error) {
		return (
			<div className="flex flex-col gap-6">
				<AppErrorState
					title={m.admin_dashboard_failed_to_fetch_data()}
					error={error}
					onRetry={() => detach(Promise.all([statsQuery.refetch(), librariesQuery.refetch()]))}
				/>
			</div>
		);
	}

	if (statsQuery.isPending || librariesQuery.isLoading) {
		return <AppLoadingState className="min-h-[32rem]" />;
	}

	const totalMediaSize = stats?.media?.totalSize ?? 0;

	const activeJobs = stats?.workers?.active ?? 0;
	const waitingJobs = stats?.workers?.waiting ?? 0;
	const failedJobs = stats?.workers?.failed ?? 0;

	return (
		<div className="flex flex-col gap-6">
			<DashboardHeader libraries={libraries} />

			<DashboardKpiStats
				stats={stats}
				totalMediaSize={totalMediaSize}
				activeJobs={activeJobs}
				waitingJobs={waitingJobs}
				failedJobs={failedJobs}
			/>

			<div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
				<DashboardServerResources stats={stats} />

				<DashboardStorageBreakdown libraries={libraries} totalMediaSize={totalMediaSize} />
			</div>

			<div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
				<DashboardWorkerQueue />
				<DashboardAuditFeed />
				<DashboardErrorLogs />
			</div>
		</div>
	);
}
