import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft } from "lucide-react";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { MetadataCard } from "@/components/cards/metadata-card";
import { LazyRender } from "@/components/lazy-render";
import { SectionHeading } from "@/components/section-heading";
import { SimpleAnimation } from "@/components/simple-animation";
import { SimplePagination } from "@/components/simple-pagination";
import { ApiImage } from "@/components/ui/api-image";
import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

const TITLE_SKELETONS = ["one", "two", "three", "four", "five", "six"] as const;

type MetadataCardItem = React.ComponentProps<typeof MetadataCard>["metadata"];

interface TaxonomyQuery {
	isLoading: boolean;
	isError: boolean;
	data?: { name: string } | null;
}

interface MetadataQuery {
	isLoading: boolean;
	isError: boolean;
	isFetching: boolean;
}

interface TaxonomyPageProps {
	icon: LucideIcon;
	taxonomyLabel: string;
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
	headerSubtitle?: string;
	/** Retry button in error blocks — rendered only when provided. */
	onTaxonomyRetry?: () => void;
	onMetadataRetry?: () => void;
	/** Error message for the titles section (defaults to the one for genres/keywords). */
	metadataErrorMessage?: string;
}

export function TaxonomyPage({
	icon: Icon,
	taxonomyLabel,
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
	headerSubtitle,
	onTaxonomyRetry,
	onMetadataRetry,
	metadataErrorMessage,
}: TaxonomyPageProps) {
	const item = taxonomyQuery.data;

	return (
		<div className="cinema-page">
			<main className="cinema-shell relative">
				<Link
					to={backTo}
					className="text-muted-foreground hover:text-primary focus-visible:ring-primary inline-flex min-h-10 items-center gap-2 rounded-sm text-sm transition-colors outline-none focus-visible:ring-2 sm:min-h-0"
				>
					<ArrowLeft className="size-4" aria-hidden="true" /> {backLabel}
				</Link>
				{taxonomyQuery.isLoading && (
					<div className="mt-8 flex gap-5" role="status" aria-busy="true" aria-label={m.components_states_loading()}>
						<Skeleton className="size-28" />
						<div className="flex flex-1 flex-col gap-3">
							<Skeleton className="h-4 w-28" />
							<Skeleton className="h-14 max-w-lg" />
						</div>
					</div>
				)}
				{!taxonomyQuery.isLoading && (taxonomyQuery.isError || !item) && (
					<AppErrorState title={errorMessage} description={m.web_check_connection()} onRetry={onTaxonomyRetry} className="mt-8 max-w-xl" />
				)}
				{item && (
					<>
						<SimpleAnimation direction="none" duration={260}>
							<header className="border-border/70 mt-8 flex flex-col gap-5 border-b pb-10 sm:mt-10 sm:flex-row sm:items-end">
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
								<div className="min-w-0">
									<p className="cinema-kicker">{taxonomyLabel}</p>
									<h1 className="cinema-title mt-4">{item.name}</h1>
									{headerSubtitle && <p className="text-muted-foreground mt-3">{headerSubtitle}</p>}
								</div>
							</header>
						</SimpleAnimation>
						<section className="mt-10 sm:mt-14">
							<SectionHeading title={sectionTitle} description={m.web_taxonomy_items_in_catalog({ count: total })} />
							{metadataQuery.isLoading && (
								<div className="poster-shelf mt-8" role="status" aria-busy="true" aria-label={m.components_states_loading()}>
									{TITLE_SKELETONS.map((key) => (
										<Skeleton key={key} className="aspect-2/3 w-full" />
									))}
								</div>
							)}
							{metadataQuery.isError && (
								<AppErrorState title={metadataErrorMessage ?? m.web_titles_fetch_failed()} onRetry={onMetadataRetry} className="mt-8" />
							)}
							{!(metadataQuery.isLoading || metadataQuery.isError) && metadata.length === 0 && (
								<AppEmptyState title={m.web_no_assigned_titles()} className="mt-8" />
							)}
							{metadata.length > 0 && !metadataQuery.isLoading && (
								<>
									<div className="poster-shelf mt-8">
										{metadata.map((title) => (
											<LazyRender key={title.id} minHeight={320} rootMargin="350px 0px" className="flex min-w-0 justify-center">
												{() => (
													<SimpleAnimation direction="up" duration={240} className="w-full">
														<MetadataCard metadata={title} fluid />
													</SimpleAnimation>
												)}
											</LazyRender>
										))}
									</div>
									<SimplePagination
										currentPage={page}
										totalPages={totalPages}
										isLoading={metadataQuery.isFetching}
										onPageChange={onPageChange}
									/>
								</>
							)}
						</section>
					</>
				)}
			</main>
		</div>
	);
}
