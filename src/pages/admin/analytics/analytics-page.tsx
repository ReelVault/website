import { useNavigate, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { RefreshCw } from "lucide-react";
import { useAdminAnalytics } from "@/client/hooks/use-insights";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection } from "@/pages/admin/admin-ui";
import { InsightsHourlyHeatmap } from "@/pages/user/insights/components/insights-hourly-heatmap";
import { m } from "@/paraglide/messages";
import { AdminLiveActivitySection } from "../_components/admin-live-activity-section";
import { AnalyticsDailyActivity } from "./components/analytics-daily-activity";
import { AnalyticsKpiGrid } from "./components/analytics-kpi-grid";
import { AnalyticsRecentStreams } from "./components/analytics-recent-streams";
import { AnalyticsTopContent } from "./components/analytics-top-content";
import { AnalyticsUserLeaderboard } from "./components/analytics-user-leaderboard";

const TIME_FILTER_OPTIONS = [
	{ days: 7, label: m.admin_analytics_period_7d() },
	{ days: 30, label: m.admin_analytics_period_30d() },
	{ days: 90, label: m.admin_analytics_period_90d() },
	{ days: 365, label: m.admin_analytics_period_1y() },
	{ days: undefined, label: m.admin_analytics_full_history() },
] as const;

export default function AdminAnalyticsPage() {
	const search = useSearch({ from: "/admin/analytics" });
	const navigate = useNavigate({ from: "/admin/analytics" });
	const selectedDays = search.days === "all" ? undefined : (search.days ?? 30);
	const analyticsQuery = useAdminAnalytics(selectedDays);
	const data = analyticsQuery.data;

	const handleRefetchAnalytics = () => {
		detach(analyticsQuery.refetch());
	};

	const handleTimeFilterChange = (value: string) => {
		const nextDays = value === "all" ? "all" : Number(value);
		detach(navigate({ search: (prev) => ({ ...prev, days: nextDays }), replace: true }));
	};

	// The header, period tabs and live activity paint above every state below;
	// only the analytics body itself swaps for loading/error rendering.
	const header = (
		<AdminPageHeader
			title={m.admin_analytics_heading()}
			actions={
				<div className="flex min-w-0 flex-wrap items-center gap-2">
					<Tabs value={selectedDays === undefined ? "all" : String(selectedDays)} onValueChange={handleTimeFilterChange}>
						<TabsList variant="boxed" className="w-full sm:w-auto">
							{TIME_FILTER_OPTIONS.map((opt) => (
								<TabsTrigger
									key={opt.label}
									value={opt.days === undefined ? "all" : String(opt.days)}
									className="flex-auto whitespace-nowrap sm:flex-none"
								>
									{opt.label}
								</TabsTrigger>
							))}
						</TabsList>
					</Tabs>

					<Button type="button" variant="outline" size="sm" onClick={handleRefetchAnalytics}>
						<RefreshCw className={cn("size-3.5", { "animate-spin": analyticsQuery.isFetching })} />
						{m.common_refresh()}
					</Button>
				</div>
			}
		/>
	);

	if (analyticsQuery.isLoading) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<AdminLiveActivitySection />
				<AppLoadingState label={m.admin_analytics_loading()} className="min-h-96" />
			</div>
		);
	}

	if (analyticsQuery.isError || !data) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<AdminLiveActivitySection />
				<AppErrorState
					title={m.admin_analytics_loading_error()}
					description={m.admin_analytics_failed_to_fetch_stats()}
					error={analyticsQuery.error}
					onRetry={handleRefetchAnalytics}
				/>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			{header}

			<AdminLiveActivitySection />

			<AnalyticsKpiGrid data={data} />

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
				<AnalyticsUserLeaderboard leaderboard={data.userLeaderboard} />
				<AnalyticsTopContent topContent={data.topContent} />
			</div>

			<AdminSection title={m.admin_analytics_activity_hours()}>
				<InsightsHourlyHeatmap heatmap={data.hourlyActivity} />
			</AdminSection>

			<AdminSection title={m.admin_analytics_daily_activity()}>
				<AnalyticsDailyActivity dailyActivity={data.dailyActivity} />
			</AdminSection>

			<AnalyticsRecentStreams recentPlays={data.recentPlays} />
		</div>
	);
}
