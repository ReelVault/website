import type { MetadataType } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { Broccoli } from "lucide-react";

import { useMetadataRecentlyAdded } from "@/client/hooks/use-metadata-queries";
import { Button } from "@/components/ui/button";
import { useInView } from "@/hooks/use-in-view";
import { m } from "@/paraglide/messages";

import { DashboardCarousel } from "../components/dashboard-carousel";
import DashboardSectionTitle from "../components/dashboard-section-title";

interface RecentlyAddedRowProps {
	type: MetadataType;
	title: string;
	actionHref: string;
	emptyTitle: string;
	emptyDescription: string;
	errorTitle: string;
}

/** One "recently added" row (movies or TV shows) under the shared section title. */
function RecentlyAddedRow({ type, title, actionHref, ...copy }: RecentlyAddedRowProps) {
	// Fetched only once the row is about to scroll into view.
	const { ref, inView } = useInView({ triggerOnce: true, rootMargin: "600px 0px" });
	const query = useMetadataRecentlyAdded(12, type, { enabled: inView });

	return (
		<div ref={ref} className="flex flex-col gap-4">
			<div className="flex items-center justify-between gap-4">
				<h3 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">{title}</h3>
				<Button variant="ghost" tone="muted" nativeButton={false} render={<Link to={actionHref} />}>
					{m.web_row_see_all()}
				</Button>
			</div>
			<DashboardCarousel items={query.data?.data ?? []} label={title} query={query} {...copy} />
		</div>
	);
}

export default function DashboardLastAdded() {
	return (
		<section className="flex flex-col gap-8 sm:gap-10">
			<DashboardSectionTitle
				icon={Broccoli}
				category={m.admin_dashboard_last_added_category()}
				title={m.admin_dashboard_last_added_title()}
				subtitle={m.admin_dashboard_last_added_subtitle()}
			/>
			<RecentlyAddedRow
				type="movie"
				title={m.web_watchlist_stats_movies()}
				actionHref="/movies"
				emptyTitle={m.web_no_recent_movies()}
				emptyDescription={m.web_add_movies_hint()}
				errorTitle={m.web_recent_movies_fetch_failed()}
			/>
			<RecentlyAddedRow
				type="tv_show"
				title={m.web_watchlist_stats_series()}
				actionHref="/series"
				emptyTitle={m.web_recent_series_empty()}
				emptyDescription={m.web_add_series_hint()}
				errorTitle={m.web_recent_series_fetch_failed()}
			/>
		</section>
	);
}
