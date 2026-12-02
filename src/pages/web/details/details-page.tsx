import { useParams } from "@tanstack/react-router";
import { useDetailsViewPreferences } from "@/client/hooks/use-details-view-preferences";
import { useDetailsView } from "@/client/hooks/use-metadata-queries";
import { AppErrorState } from "@/components/app-states";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { DetailsPageSkeleton } from "./components/details-page-skeleton";
import { DetailsSections } from "./details-sections";
import DetailsHeader from "./sections/details-header";

export default function DetailsByIdPage() {
	const { id } = useParams({ from: "/_web/details/$id" });
	const detailsViewQuery = useDetailsView(id);
	const layout = useDetailsViewPreferences();
	usePageTitle(detailsViewQuery.data?.metadata.title);

	if (detailsViewQuery.isLoading) return <DetailsPageSkeleton />;

	if (detailsViewQuery.isError || !detailsViewQuery.data) {
		return (
			<div className="cinema-page">
				<div className="cinema-shell">
					<AppErrorState
						title={m.web_details_fetch_failed()}
						description={m.web_check_connection()}
						error={detailsViewQuery.error}
						onRetry={() => detach(detailsViewQuery.refetch())}
					/>
				</div>
			</div>
		);
	}

	const metadata = detailsViewQuery.data.metadata;

	return (
		<div className="cinema-page">
			<DetailsHeader metadata={metadata} />
			<DetailsSections metadata={metadata} id={id} layout={layout} />
		</div>
	);
}
