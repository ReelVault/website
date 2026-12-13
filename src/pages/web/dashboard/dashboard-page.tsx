import type { ComponentType } from "react";
import { useDashboardRowPreferences } from "@/client/hooks/use-dashboard-row-preferences";
import { LazyRender } from "@/components/lazy-render";
import { usePageTitle } from "@/hooks/use-page-title";
import { m } from "@/paraglide/messages";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";
import type { DashboardRowId } from "@/utils/dashboard-row-preferences";
import DashboardContinueWatching from "./sections/dashboard-continue-watching";
import DashboardHero from "./sections/dashboard-hero";
import DashboardLastAdded from "./sections/dashboard-last-added";
import DashboardPopular from "./sections/dashboard-popular";
import DashboardRecommendations from "./sections/dashboard-recommendations";

const ROWS: Record<DashboardRowId, ComponentType> = {
	continueWatching: DashboardContinueWatching,
	recommendations: DashboardRecommendations,
	popular: DashboardPopular,
	lastAdded: DashboardLastAdded,
};

const ROW_MIN_HEIGHT: Record<DashboardRowId, number> = {
	continueWatching: 240,
	recommendations: 380,
	popular: 380,
	lastAdded: 380,
};

export default function DashboardPage() {
	usePageTitle(m.navbar_dashboard());
	const layout = useDashboardRowPreferences();
	const hiddenRows = new Set(layout.hidden);
	const visibleRows = layout.order.filter((id) => !hiddenRows.has(id));

	return (
		<div className="bg-background relative min-h-screen w-full overflow-x-hidden">
			<DashboardHero />

			<main
				id="main-content"
				tabIndex={-1}
				className="cinema-canvas flex flex-col gap-14 pt-10 pb-28 md:pb-20 lg:gap-16 [&>div[data-rendered]:empty]:hidden"
			>
				{visibleRows.map((id) => {
					const Row = ROWS[id];

					return (
						<LazyRender key={id} minHeight={ROW_MIN_HEIGHT[id]} rootMargin="400px 0px">
							{() => <Row />}
						</LazyRender>
					);
				})}

				{/* Plugin-contributed rows (e.g. media-requests "Coming soon") — after the native shelves. */}
				<LazyRender minHeight={380} rootMargin="800px 0px">
					{() => <PluginSlotHost name="dashboard-section" />}
				</LazyRender>
			</main>
		</div>
	);
}
