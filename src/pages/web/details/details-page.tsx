import { useParams } from "@tanstack/react-router";
import { useLayoutEffect } from "react";
import { useDetailsViewPreferences } from "@/client/hooks/use-details-view-preferences";
import { useDetailsActions, useDetailsMetadata } from "@/client/hooks/use-metadata-queries";
import { AppErrorState } from "@/components/app-states";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { DetailsPageSkeleton } from "./components/details-page-skeleton";
import { DetailsSections } from "./details-sections";
import DetailsHeader from "./sections/details-header";

export default function DetailsByIdPage() {
	const { id } = useParams({ from: "/_web/details/$id" });

	// Keyed by id: opening another title mounts a fresh page, which starts at the top.
	return <DetailsContent key={id} id={id} />;
}

function DetailsContent({ id }: { id: string }) {
	const detailsQuery = useDetailsMetadata(id);
	const actionsQuery = useDetailsActions(id);
	const layout = useDetailsViewPreferences();
	usePageTitle(detailsQuery.data?.title);

	// A title page opened from a scrolled list must start at the top. Reset once per mount
	// (the page is keyed by id), so the skeleton-to-content swap does not move it again.
	useLayoutEffect(() => {
		window.scrollTo(0, 0);
	}, []);

	if (detailsQuery.isLoading) return <DetailsPageSkeleton />;

	if (detailsQuery.isError || !detailsQuery.data) {
		return (
			<main id="main-content" tabIndex={-1} className="cinema-page">
				<div className="cinema-shell">
					<AppErrorState
						title={m.web_details_fetch_failed()}
						description={m.web_check_connection()}
						error={detailsQuery.error}
						onRetry={() => detach(detailsQuery.refetch())}
					/>
				</div>
			</main>
		);
	}

	const metadata = detailsQuery.data;

	return (
		<main id="main-content" tabIndex={-1} className="cinema-page">
			<DetailsHeader metadata={metadata} />
			<DetailsSections metadata={metadata} id={id} layout={layout} actions={actionsQuery.data} />
		</main>
	);
}
