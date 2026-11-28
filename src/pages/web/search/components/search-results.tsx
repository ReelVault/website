import type { SearchResult } from "@reelvault/sdk";
import type { ReactNode } from "react";
import { SectionHeading } from "@/components/section-heading";
import { SimplePagination } from "@/components/simple-pagination";
import { m } from "@/paraglide/messages";
import {
	CollectionSearchCard,
	CompanySearchCard,
	EpisodeSearchCard,
	GenreSearchCard,
	KeywordSearchCard,
	PersonSearchCard,
	TitleSearchCard,
} from "./search-result-cards";

function SearchSection({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex flex-col gap-6">
			<SectionHeading title={title} />
			{children}
		</section>
	);
}

interface SearchGroups {
	titles: SearchResult[];
	people: SearchResult[];
	collections: SearchResult[];
	genres: SearchResult[];
	keywords: SearchResult[];
	companies: SearchResult[];
	episodes: SearchResult[];
}

/** Presentation-only grouping of one server page; nothing is sliced or re-fetched in the browser. */
function groupResults(results: readonly SearchResult[]): SearchGroups {
	const groups: SearchGroups = {
		titles: [],
		people: [],
		collections: [],
		genres: [],
		keywords: [],
		companies: [],
		episodes: [],
	};
	for (const item of results) {
		switch (item.type) {
			case "movie":
			case "tv_show":
				groups.titles.push(item);
				break;
			case "person":
				groups.people.push(item);
				break;
			case "collection":
				groups.collections.push(item);
				break;
			case "genre":
				groups.genres.push(item);
				break;
			case "keyword":
				groups.keywords.push(item);
				break;
			case "company":
				groups.companies.push(item);
				break;
			case "episode":
				groups.episodes.push(item);
				break;
			default:
				break;
		}
	}

	return groups;
}

export function SearchResults({
	results,
	page,
	totalPages,
	isLoading,
	onPageChange,
}: {
	results: readonly SearchResult[];
	page: number;
	totalPages: number;
	isLoading: boolean;
	onPageChange: (page: number) => void;
}) {
	const groups = groupResults(results);

	return (
		<div className="flex flex-col gap-12">
			{groups.titles.length > 0 && (
				<SearchSection title={m.components_search_titles_heading()}>
					<div className="poster-shelf">
						{groups.titles.map((item) => (
							<TitleSearchCard key={`${item.type}:${item.id}`} item={item} />
						))}
					</div>
				</SearchSection>
			)}

			{groups.people.length > 0 && (
				<SearchSection title={m.components_search_people_heading()}>
					<div className="poster-shelf">
						{groups.people.map((item) => (
							<PersonSearchCard key={item.id} item={item} />
						))}
					</div>
				</SearchSection>
			)}

			{groups.collections.length > 0 && (
				<SearchSection title={m.components_search_collections_heading()}>
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
						{groups.collections.map((item) => (
							<CollectionSearchCard key={item.id} item={item} />
						))}
					</div>
				</SearchSection>
			)}

			{groups.genres.length > 0 && (
				<SearchSection title={m.components_search_genres_heading()}>
					<div className="flex flex-wrap gap-2">
						{groups.genres.map((item) => (
							<GenreSearchCard key={item.id} item={item} />
						))}
					</div>
				</SearchSection>
			)}

			{groups.keywords.length > 0 && (
				<SearchSection title={m.web_search_filter_keywords()}>
					<div className="flex flex-wrap gap-2">
						{groups.keywords.map((item) => (
							<KeywordSearchCard key={item.id} item={item} />
						))}
					</div>
				</SearchSection>
			)}

			{groups.companies.length > 0 && (
				<SearchSection title={m.web_search_filter_companies()}>
					<div className="flex flex-wrap gap-2">
						{groups.companies.map((item) => (
							<CompanySearchCard key={item.id} item={item} />
						))}
					</div>
				</SearchSection>
			)}

			{groups.episodes.length > 0 && (
				<SearchSection title={m.web_search_episodes_heading()}>
					<div className="poster-shelf">
						{groups.episodes.map((item) => (
							<EpisodeSearchCard key={item.id} item={item} />
						))}
					</div>
				</SearchSection>
			)}

			<SimplePagination currentPage={page} totalPages={totalPages} isLoading={isLoading} onPageChange={onPageChange} />
		</div>
	);
}
