import { usePersonData } from "@/client/hooks/use-person-data";
import { AppErrorState } from "@/components/app-states";
import { SectionHeading } from "@/components/section-heading";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { PersonFilmographyList } from "./components/person-filmography-list";
import { PersonHero } from "./components/person-hero";
import { PersonPageSkeleton } from "./components/person-page-skeleton";
import { PersonSidebar } from "./components/person-sidebar";
import { PersonStats } from "./components/person-stats";

export default function PersonByIdPage({ id = "" }: { id?: string }) {
	const { personData, personMetadataList, isLoading, error, refetch } = usePersonData(id);
	usePageTitle(personData?.name);

	if (isLoading) return <PersonPageSkeleton />;

	if (error || !personData) {
		return (
			<div className="cinema-page">
				<div className="cinema-shell">
					<AppErrorState
						className="max-w-xl"
						title={m.web_person_fetch_failed()}
						description={m.web_check_connection()}
						onRetry={() => {
							detach(refetch());
						}}
					/>
				</div>
			</div>
		);
	}

	return (
		<div className="cinema-page">
			<div className="pointer-events-none absolute top-0 left-1/4 h-125 w-125 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--primary)_12%,transparent)_0%,transparent_70%)]" />

			<div className="cinema-canvas flex flex-col gap-10 sm:gap-12">
				<PersonHero personId={personData.id} name={personData.name} />

				<div className="flex flex-col gap-10 sm:gap-12 xl:flex-row xl:items-start">
					<PersonSidebar personData={personData} />

					<div className="flex min-w-0 flex-1 flex-col gap-10 sm:gap-12">
						<PersonStats metadata={personMetadataList} />

						<section className="flex flex-col gap-6">
							<SectionHeading
								title={m.web_person_filmography()}
								description={m.web_person_titles_with_person({ count: personMetadataList.length })}
							/>
							<PersonFilmographyList metadataList={personMetadataList} />
						</section>
					</div>
				</div>
			</div>
		</div>
	);
}
