import { Link, useParams } from "@tanstack/react-router";
import { Film } from "lucide-react";
import { type ReactNode, useLayoutEffect } from "react";

import { useDetailsViewPreferences } from "@/client/hooks/use-details-view-preferences";
import { useDetailsMetadata } from "@/client/hooks/use-metadata-queries";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { resourceErrorKind } from "@/utils/resource-error-kind";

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
	const layout = useDetailsViewPreferences();
	usePageTitle(detailsQuery.data?.title);

	// A title page opened from a scrolled list must start at the top. Reset once per mount
	// (the page is keyed by id), so the skeleton-to-content swap does not move it again.
	useLayoutEffect(() => {
		window.scrollTo(0, 0);
	}, []);

	if (detailsQuery.isLoading) return <DetailsPageSkeleton />;

	if (!detailsQuery.data) {
		const errorKind = resourceErrorKind(detailsQuery.error);
		let content: ReactNode;

		if (errorKind === "not-found" || errorKind === "denied") {
			content = (
				<AppEmptyState
					icon={Film}
					title={errorKind === "not-found" ? m.web_details_not_found() : m.auth_no_access_title()}
					description={errorKind === "not-found" ? m.web_details_not_found_desc() : m.auth_no_access_desc()}
					action={
						<Button variant="outline" nativeButton={false} render={<Link to="/" />}>
							{m.common_home_page()}
						</Button>
					}
					className="max-w-xl"
				/>
			);
		} else {
			content = (
				<AppErrorState
					title={m.web_details_fetch_failed()}
					description={m.web_check_connection()}
					error={detailsQuery.error}
					onRetry={() => detach(detailsQuery.refetch())}
				/>
			);
		}

		return (
			<main id="main-content" tabIndex={-1} className="cinema-page">
				<div className="cinema-shell">{content}</div>
			</main>
		);
	}

	const metadata = detailsQuery.data;

	return (
		<main id="main-content" tabIndex={-1} className="cinema-page">
			<DetailsHeader metadata={metadata} />
			<DetailsSections metadata={metadata} id={id} layout={layout} actions={metadata.actions} />
		</main>
	);
}
