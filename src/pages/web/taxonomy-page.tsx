import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft } from "lucide-react";

import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { MetadataCard } from "@/components/cards/metadata-card";
import { MetadataCardActionsProvider } from "@/components/cards/metadata-card-actions-provider";
import { LazyRender } from "@/components/lazy-render";
import { PageHeader } from "@/components/page-header";
import { SectionHeading } from "@/components/section-heading";
import { SimplePagination } from "@/components/simple-pagination";
import { ApiImage } from "@/components/ui/api-image";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePageTitle } from "@/hooks/use-page-title";
import { m } from "@/paraglide/messages";
import { resourceErrorKind } from "@/utils/resource-error-kind";

const TITLE_SKELETONS = ["one", "two", "three", "four", "five", "six"] as const;

type MetadataCardItem = React.ComponentProps<typeof MetadataCard>["metadata"];

interface TaxonomyQuery {
	isLoading: boolean;
	isError: boolean;
	error?: unknown;
	data?: { name: string } | null;
}

interface MetadataQuery {
	isLoading: boolean;
	isError: boolean;
	isFetching: boolean;
	data?: unknown;
}

interface TaxonomyPageProps {
	icon: LucideIcon;
	sectionTitle: string;
	errorMessage: string;
	taxonomyQuery: TaxonomyQuery;
	metadataQuery: MetadataQuery;
	metadata: MetadataCardItem[];
	total: number;
	totalPages: number;
	page: number;
	onPageChange: (page: number) => void;
	/** Target and label of the back link above the header. */
	backTo: "/" | "/companies";
	backLabel: string;
	/** Entity logo (e.g. company) — replaces the header icon when present. */
	logoImageId?: string | null;
	/** Logo version — image cache key (busting when the file is replaced). */
	logoUpdatedAt?: Date | string | null;
	/** Extra line under the title (e.g. the company's original name). */
	/** Retry button in error blocks — rendered only when provided. */
	onTaxonomyRetry?: () => void;
	onMetadataRetry?: () => void;
	/** Error message for the titles section (defaults to the one for genres/keywords). */
	metadataErrorMessage?: string;
}

export function TaxonomyPage({
	icon: Icon,
	sectionTitle,
	errorMessage,
	taxonomyQuery,
	metadataQuery,
	metadata,
	total,
	totalPages,
	page,
	onPageChange,
	backTo,
	backLabel,
	logoImageId,
	logoUpdatedAt,
	onTaxonomyRetry,
	onMetadataRetry,
	metadataErrorMessage,
}: TaxonomyPageProps) {
	const item = taxonomyQuery.data;
	const notFound = !(taxonomyQuery.isLoading || item) && resourceErrorKind(taxonomyQuery.error) === "not-found";
	usePageTitle(item?.name);
	// The titles section follows the metadata query alone (its own loading /
	// error / empty states below); a settled entity failure without data hides
	// it, while a failed refetch with the entity in cache keeps it.
	const showTitlesSection = item !== undefined || taxonomyQuery.isLoading;

	return (
		<div className="cinema-page">
			<main id="main-content" tabIndex={-1} className="cinema-canvas relative">
				<Link
					to={backTo}
					preloadDelay={250}
					className="text-muted-foreground hover:text-primary inline-flex min-h-10 items-center gap-2 rounded-sm text-sm transition-colors sm:min-h-0"
				>
					<ArrowLeft className="size-4" aria-hidden="true" /> {backLabel}
				</Link>
				{taxonomyQuery.isLoading && (
					<div
						className="border-border/70 mt-8 mb-8 flex gap-5 border-b pb-8 sm:mt-10"
						role="status"
						aria-busy="true"
						aria-label={m.components_states_loading()}
					>
						<Skeleton className="size-28" />
						<div className="flex flex-1 flex-col gap-3">
							<Skeleton className="h-4 w-28" />
							<Skeleton className="h-14 max-w-lg" />
						</div>
					</div>
				)}
				{notFound ? (
					<AppEmptyState
						icon={Icon}
						title={m.web_taxonomy_not_found()}
						description={m.web_taxonomy_not_found_desc()}
						action={
							<Button variant="outline" nativeButton={false} render={<Link to={backTo} />}>
								{backLabel}
							</Button>
						}
						className="mt-8 max-w-xl"
					/>
				) : (
					!(taxonomyQuery.isLoading || item) && (
						<AppErrorState
							title={errorMessage}
							description={m.web_check_connection()}
							onRetry={onTaxonomyRetry}
							className="mt-8 max-w-xl"
						/>
					)
				)}
				{item && (
					<PageHeader
						contained={false}
						className="mt-8 sm:mt-10"
						media={
							<div className="cinema-surface text-primary flex size-28 shrink-0 items-center justify-center overflow-hidden p-4">
								{logoImageId ? (
									<ApiImage
										fileId={logoImageId}
										cacheKey={logoUpdatedAt}
										alt={item.name}
										width={224}
										aspectRatio={1}
										className="object-contain"
									/>
								) : (
									<Icon className="size-9" aria-hidden="true" />
								)}
							</div>
						}
						title={item.name}
					/>
				)}
				{showTitlesSection && (
					<TaxonomyTitlesSection
						sectionTitle={sectionTitle}
						metadataQuery={metadataQuery}
						metadata={metadata}
						total={total}
						totalPages={totalPages}
						page={page}
						onPageChange={onPageChange}
						onMetadataRetry={onMetadataRetry}
						metadataErrorMessage={metadataErrorMessage}
					/>
				)}
			</main>
		</div>
	);
}

function TaxonomyTitlesSection({
	sectionTitle,
	metadataQuery,
	metadata,
	total,
	totalPages,
	page,
	onPageChange,
	onMetadataRetry,
	metadataErrorMessage,
}: {
	sectionTitle: string;
	metadataQuery: MetadataQuery;
	metadata: MetadataCardItem[];
	total: number;
	totalPages: number;
	page: number;
	onPageChange: (page: number) => void;
	onMetadataRetry?: () => void;
	metadataErrorMessage?: string;
}) {
	return (
		<section className="mt-10 sm:mt-14">
			<SectionHeading title={sectionTitle} description={m.web_taxonomy_items_in_catalog({ count: total })} />
			{metadataQuery.isLoading && (
				<div className="poster-shelf mt-8" role="status" aria-busy="true" aria-label={m.components_states_loading()}>
					{TITLE_SKELETONS.map((key) => (
						<Skeleton key={key} className="aspect-2/3 w-full" />
					))}
				</div>
			)}
			{metadataQuery.isError && metadataQuery.data === undefined && metadata.length === 0 && (
				<AppErrorState title={metadataErrorMessage ?? m.web_titles_fetch_failed()} onRetry={onMetadataRetry} className="mt-8" />
			)}
			{!(metadataQuery.isLoading || (metadataQuery.isError && metadataQuery.data === undefined)) && metadata.length === 0 && (
				<AppEmptyState title={m.web_no_assigned_titles()} className="mt-8" />
			)}
			{metadata.length > 0 && !metadataQuery.isLoading && (
				<>
					<MetadataCardActionsProvider>
						<div className="poster-shelf mt-8">
							{metadata.map((title) => (
								<LazyRender key={title.id} minHeight={320} rootMargin="350px 0px" className="flex min-w-0 justify-center">
									{() => <MetadataCard metadata={title} fluid />}
								</LazyRender>
							))}
						</div>
					</MetadataCardActionsProvider>
					<SimplePagination currentPage={page} totalPages={totalPages} isLoading={metadataQuery.isFetching} onPageChange={onPageChange} />
				</>
			)}
		</section>
	);
}
