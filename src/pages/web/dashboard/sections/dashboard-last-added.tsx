import type { MetadataType } from "@reelvault/sdk";
import { useInView } from "react-intersection-observer";
import { useMetadataRecentlyAdded } from "@/client/hooks/use-metadata-queries";
import { m } from "@/paraglide/messages";
import { DashboardDiscoverySection } from "../components/dashboard-discovery-section";

interface RecentlyAddedSectionProps {
	type: MetadataType;
	title: string;
	actionHref: string;
	emptyTitle: string;
	emptyDescription: string;
	errorTitle: string;
}

function RecentlyAddedSection({ type, title, actionHref, ...copy }: RecentlyAddedSectionProps) {
	// Fetched only once the row is about to scroll into view.
	const { ref, inView } = useInView({ triggerOnce: true, rootMargin: "600px 0px" });
	const query = useMetadataRecentlyAdded(12, type, { enabled: inView });

	return (
		<div ref={ref}>
			<DashboardDiscoverySection
				title={title}
				action={{ label: m.web_row_see_all(), to: actionHref }}
				items={query.data?.data ?? []}
				query={query}
				{...copy}
			/>
		</div>
	);
}

/** "New movies" and "New TV shows" shelves, each linking to its catalog. */
export default function DashboardLastAdded() {
	return (
		<div className="flex flex-col gap-14 lg:gap-16">
			<RecentlyAddedSection
				type="movie"
				title={m.web_row_new_movies()}
				actionHref="/movies"
				emptyTitle={m.web_no_recent_movies()}
				emptyDescription={m.web_add_movies_hint()}
				errorTitle={m.web_recent_movies_fetch_failed()}
			/>
			<RecentlyAddedSection
				type="tv_show"
				title={m.web_row_new_series()}
				actionHref="/series"
				emptyTitle={m.web_recent_series_empty()}
				emptyDescription={m.web_add_series_hint()}
				errorTitle={m.web_recent_series_fetch_failed()}
			/>
		</div>
	);
}
