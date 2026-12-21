import { cn } from "cn";
import { Download, RefreshCw } from "lucide-react";
import { lazy, type ReactNode, Suspense, useState } from "react";

import { reelvault } from "@/client/client";
import { useAdminResources } from "@/client/hooks/use-admin-resources";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { downloadResponse } from "@/utils/download-response";

import { ResourceAggregatesGrid } from "./components/resource-aggregates-section";
import { ResourceAlertsSection } from "./components/resource-alerts-section";
import { ResourceConfigSection } from "./components/resource-config-section";
import { ResourceHistoryChart } from "./components/resource-history-chart";
import { ResourceMetricsGrid } from "./components/resource-metrics-grid";
import { ServerRescueStatus } from "./components/server-rescue-status";

// Diagnostics and cache stats sit below the fold and pull heavier panels.
const FfmpegHwaccelDiagnostics = lazy(async () => {
	const mod = await import("./components/ffmpeg-hwaccel-diagnostics");

	return { default: mod.FfmpegHwaccelDiagnostics };
});
const ResourceCacheStats = lazy(async () => {
	const mod = await import("./components/resource-cache-stats");

	return { default: mod.ResourceCacheStats };
});
const SystemCpuInfo = lazy(async () => {
	const mod = await import("./components/system-cpu-info");

	return { default: mod.SystemCpuInfo };
});
const WorkerAllocations = lazy(async () => {
	const mod = await import("./components/worker-allocations");

	return { default: mod.WorkerAllocations };
});

const SKELETON_KEYS = ["1", "2", "3", "4"] as const;
/** History windows in hours; the server keeps (and serves) at most 24 h of metrics. */
const RESOURCE_WINDOWS: readonly number[] = [1, 6, 24];

function windowLabel(hours: number): string {
	return hours >= 24 ? m.admin_resources_window_days({ count: hours / 24 }) : m.admin_resources_window_hours({ count: hours });
}

function openResourceExport(format: "csv" | "json", hours: number) {
	detach(
		downloadResponse(reelvault.admin.logs.exportResources({ format, hours }), {
			fallbackFilename: `resources-${hours}h.${format === "json" ? "json" : "csv"}`,
		}),
	);
}

export default function AdminResourcesPage() {
	const [hours, setHours] = useState<number>(24);
	const resourcesQuery = useAdminResources(hours);
	const data = resourcesQuery.data;

	let content: ReactNode;
	if (resourcesQuery.isPending) {
		content = (
			<div className="flex flex-col gap-6">
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					{SKELETON_KEYS.map((key) => (
						<Skeleton key={key} className="h-32" />
					))}
				</div>
				<Skeleton className="h-64" />
			</div>
		);
	} else if (resourcesQuery.isError && data === undefined) {
		content = (
			<AppErrorState
				title={m.admin_resources_failed_to_fetch_data()}
				error={resourcesQuery.error}
				onRetry={() => detach(resourcesQuery.refetch)}
			/>
		);
	} else if (!data?.current) {
		content = <AppEmptyState title={m.common_no_data_available()} description={m.admin_resources_no_samples_yet()} />;
	} else {
		content = (
			<div className="flex flex-col gap-6">
				{/* Window of the history charts and of the export */}
				<div className="flex flex-wrap items-center justify-between gap-3">
					<ToggleGroup
						multiple={false}
						value={[String(hours)]}
						aria-label={m.admin_resources_window_label()}
						onValueChange={(value) => {
							const next = Number(value[0]);
							if (RESOURCE_WINDOWS.includes(next)) setHours(next);
						}}
						variant="outline"
						size="sm"
					>
						{RESOURCE_WINDOWS.map((option) => (
							<ToggleGroupItem key={option} value={String(option)} size="sm">
								{windowLabel(option)}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
					<div className="flex items-center gap-2">
						<Button variant="outline" size="sm" onClick={() => openResourceExport("csv", hours)}>
							<Download className="size-3.5" />
							{m.admin_resources_export_csv()}
						</Button>
						<Button variant="outline" size="sm" onClick={() => openResourceExport("json", hours)}>
							<Download className="size-3.5" />
							{m.admin_resources_export_json()}
						</Button>
					</div>
				</div>

				{/* Stall-protection: prominent banner while rescuing, slim strip when healthy */}
				<ServerRescueStatus rescue={data.rescue} />

				<ResourceMetricsGrid current={data.current} />

				{/* Monitoring / throttling configuration — compact strip */}
				<ResourceConfigSection config={data.config} />

				{/* 24h history chart + aggregates, the page's primary overview */}
				{data.history.length > 0 && (
					<AdminSection title={m.admin_resources_history_window({ window: windowLabel(hours) })}>
						<div className="flex flex-col gap-4">
							<ResourceHistoryChart history={data.history} />
							<ResourceAggregatesGrid aggregates={data.aggregates} />
						</div>
					</AdminSection>
				)}

				{/* Threshold alerts (renders nothing when there are none) */}
				<ResourceAlertsSection alerts={data.alerts} />

				{/* Compute capacity + per-worker concurrency, side by side */}
				<LazyRender minHeight={280} rootMargin="400px 0px" className="flex flex-col gap-6">
					{() => (
						<>
							<div className="grid gap-6 lg:grid-cols-2">
								<Suspense fallback={<Skeleton className="h-64" />}>
									<SystemCpuInfo cpu={data.systemCpu} />
								</Suspense>
								<Suspense fallback={<Skeleton className="h-64" />}>
									<WorkerAllocations allocations={data.workerAllocations} />
								</Suspense>
							</div>

							{/* Storage caches + ffmpeg diagnostics, side by side */}
							<div className="grid gap-6 lg:grid-cols-2">
								<Suspense fallback={<Skeleton className="h-64" />}>
									<ResourceCacheStats />
								</Suspense>
								<Suspense fallback={<Skeleton className="h-64" />}>
									<FfmpegHwaccelDiagnostics />
								</Suspense>
							</div>
						</>
					)}
				</LazyRender>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				title={m.admin_resources_system_section()}
				actions={
					<Button variant="outline" size="sm" onClick={() => detach(resourcesQuery.refetch)} disabled={resourcesQuery.isFetching}>
						<RefreshCw className={cn("size-3.5", { "animate-spin": resourcesQuery.isFetching })} />
						{m.common_refresh()}
					</Button>
				}
			/>

			{content}
		</div>
	);
}
