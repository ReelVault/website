import { Sparkles } from "lucide-react";

import { useDiscoveryDashboardRecommendations, useDiscoveryShelf } from "@/client/hooks/use-discovery";
import { m } from "@/paraglide/messages";

import { DashboardDiscoverySection } from "../components/dashboard-discovery-section";

export default function DashboardRecommendations() {
	const recommendationsQuery = useDiscoveryDashboardRecommendations();
	const recommendations = recommendationsQuery.data?.items ?? [];
	// Trending is read only for a profile that has no recommendations yet. Cached
	// empty recommendations keep the fallback on a failed refetch too.
	const needsFallback = recommendationsQuery.data !== undefined && recommendations.length === 0;
	const trendingQuery = useDiscoveryShelf("trending", { enabled: needsFallback });
	const trending = trendingQuery.data?.items ?? [];
	const discoverQuery = needsFallback ? trendingQuery : recommendationsQuery;
	const baseItems = needsFallback ? trending : recommendations;
	const isFallbackTrending = needsFallback && trending.length > 0;

	return (
		<DashboardDiscoverySection
			icon={Sparkles}
			category={isFallbackTrending ? m.web_trending_now() : m.web_for_you()}
			title={m.web_for_you_title()}
			subtitle={isFallbackTrending ? m.web_hits_subtitle() : m.web_for_you_subtitle()}
			action={{ label: m.web_row_see_all(), to: "/discovery" }}
			items={baseItems.slice(5)}
			query={discoverQuery}
			errorTitle={m.web_recommendations_fetch_failed()}
			errorDescription={m.web_suggestions_problem()}
			emptyTitle={m.web_no_recommendations()}
			emptyDescription={m.web_watch_for_suggestions()}
		/>
	);
}
