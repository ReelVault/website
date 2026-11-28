import type { GlobalSearchResponse } from "@reelvault/sdk";
import type { ReactNode } from "react";
import { useMetadataCards } from "@/client/hooks/use-metadata-queries";
import { MetadataCard } from "@/components/cards/metadata-card";
import { SectionHeading } from "@/components/section-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";
import { CollectionSearchCard, GenreSearchCard, PersonSearchCard, type SearchResultItem } from "./search-result-cards";

function SearchSection({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex flex-col gap-6">
			<SectionHeading title={title} />
			{children}
		</section>
	);
}

const SKELETON_KEYS = ["one", "two", "three", "four", "five", "six"] as const;

/** Title hits as the same poster cards as the library (year, rating, genre, actions). */
function TitleResults({ ids }: { ids: string[] }) {
	const { data: cards, isPending } = useMetadataCards(ids);

	return (
		<div className="poster-shelf" aria-busy={isPending}>
			{isPending
				? SKELETON_KEYS.slice(0, Math.min(ids.length, SKELETON_KEYS.length)).map((key) => (
						<div key={key} className="flex flex-col gap-3">
							<Skeleton className="aspect-2/3 w-full" />
							<Skeleton className="h-4 w-3/4" />
						</div>
					))
				: cards?.map((item) => <MetadataCard key={item.id} metadata={item} fluid />)}
		</div>
	);
}

export function SearchResults({ results }: { results: GlobalSearchResponse }) {
	const titles: SearchResultItem[] = results.titles.map((item) => ({
		id: item.id,
		title: item.title,
		type: item.type,
		imageId: item.imageId ?? null,
		imageUpdatedAt: item.imageUpdatedAt ?? null,
	}));
	const people: SearchResultItem[] = results.people.map((item) => ({
		id: item.id,
		title: item.name,
		type: undefined,
		imageId: item.imageId ?? null,
		imageUpdatedAt: item.imageUpdatedAt ?? null,
	}));
	const collections: SearchResultItem[] = results.collections.map((item) => ({
		id: item.id,
		title: item.name,
		type: undefined,
		imageId: item.imageId ?? null,
		imageUpdatedAt: item.imageUpdatedAt ?? null,
	}));
	const genres: SearchResultItem[] = results.genres.map((item) => ({
		id: item.id,
		title: item.name,
		type: undefined,
		imageId: null,
		imageUpdatedAt: null,
	}));

	return (
		<div className="flex flex-col gap-12">
			{titles.length > 0 && (
				<SearchSection title={m.components_search_titles_heading()}>
					<TitleResults ids={titles.map((item) => item.id)} />
				</SearchSection>
			)}

			{people.length > 0 && (
				<SearchSection title={m.components_search_people_heading()}>
					<div className="poster-shelf">
						{people.map((item) => (
							<PersonSearchCard key={item.id} item={item} />
						))}
					</div>
				</SearchSection>
			)}

			{collections.length > 0 && (
				<SearchSection title={m.components_search_collections_heading()}>
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
						{collections.map((item) => (
							<CollectionSearchCard key={item.id} item={item} />
						))}
					</div>
				</SearchSection>
			)}

			{genres.length > 0 && (
				<SearchSection title={m.components_search_genres_heading()}>
					<div className="flex flex-wrap gap-2">
						{genres.map((item) => (
							<GenreSearchCard key={item.id} item={item} />
						))}
					</div>
				</SearchSection>
			)}
		</div>
	);
}
