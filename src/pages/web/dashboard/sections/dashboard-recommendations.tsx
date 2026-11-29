import { Sparkles } from "lucide-react";
import { useDiscovery } from "@/client/hooks/use-discovery";
import { m } from "@/paraglide/messages";
import { DashboardDiscoverySection } from "../components/dashboard-discovery-section";

export default function DashboardRecommendations() {
	const { discoverQuery, discoverView } = useDiscovery();

	// The projected rows are already typed by the SDK's discover response.
	const recommendations = discoverView?.recommendations ?? [];
	const trending = discoverView?.trending ?? [];
	const baseItems = recommendations.length > 0 ? recommendations : trending;
	const isFallbackTrending = recommendations.length === 0 && trending.length > 0;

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
