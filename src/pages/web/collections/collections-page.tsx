import { useNavigate, useSearch } from "@tanstack/react-router";
import { useCollections } from "@/client/hooks/use-collections";
import { PageHeader } from "@/components/page-header";
import { SectionHeading } from "@/components/section-heading";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { CollectionStates, CollectionsList } from "./collections-view";

export default function CollectionsPage() {
	usePageTitle(m.navbar_collections());
	const { page = 1 } = useSearch({ from: "/_web/collections/" });
	const navigate = useNavigate({ from: "/collections/" });
	const setPage = (next: number) => {
		detach(navigate({ search: { page: next > 1 ? next : undefined }, replace: true }));
	};
	const { data: collections, isLoading, isError, refetch } = useCollections(page);

	return (
		<div className="cinema-page">
			<PageHeader title={m.web_collections_heading()} />

			<main className="cinema-canvas relative">
				<section aria-labelledby="collections-heading">
					<div className="mb-7">
						<SectionHeading
							id="collections-heading"
							title={m.web_all_collections()}
							description={
								isLoading ? m.common_loading_collections() : m.web_collections_available_count({ count: collections?.total ?? 0 })
							}
						/>
					</div>
					<CollectionStates isLoading={isLoading} isError={isError} collections={collections} onRetry={() => detach(refetch())} />
					<CollectionsList collections={collections} showContent={!(isLoading || isError)} onPageChange={setPage} />
				</section>
			</main>
		</div>
	);
}
