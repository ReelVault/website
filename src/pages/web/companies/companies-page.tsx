import { Link } from "@tanstack/react-router";
import { ArrowRight, Building2 } from "lucide-react";

import { useCompanies } from "@/client/hooks/use-companies";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { PageHeader } from "@/components/page-header";
import { SectionHeading } from "@/components/section-heading";
import { ApiImage } from "@/components/ui/api-image";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

const COMPANY_SKELETONS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

export default function CompaniesPage() {
	const { data, isLoading, isError, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useCompanies();
	const companies = data?.pages.flatMap((page) => page.data) ?? [];
	const total = data?.pages[0]?.total ?? companies.length;
	usePageTitle(m.web_studios_and_companies());

	return (
		<div className="cinema-page">
			<PageHeader title={m.web_studios_and_companies()} />

			<main id="main-content" tabIndex={-1} className="cinema-canvas relative">
				<section aria-labelledby="companies-heading">
					<div className="mb-6">
						<SectionHeading
							id="companies-heading"
							title={m.web_all_studios()}
							description={isLoading ? m.common_loading_catalog() : m.web_companies_count_in_catalog({ count: total })}
						/>
					</div>
					{isLoading && (
						<div
							className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
							role="status"
							aria-busy="true"
							aria-label={m.web_loading_companies()}
						>
							{COMPANY_SKELETONS.map((key) => (
								<Skeleton key={key} className="h-24" />
							))}
						</div>
					)}
					{isError && data === undefined && (
						<AppErrorState
							title={m.web_companies_fetch_failed()}
							description={m.web_check_connection()}
							onRetry={() => detach(refetch())}
							className="max-w-xl"
						/>
					)}
					{!(isLoading || (isError && data === undefined)) && companies.length === 0 && (
						<AppEmptyState
							icon={Building2}
							title={m.web_no_companies_heading()}
							description={m.web_producers_appear_hint()}
							className="max-w-xl"
						/>
					)}
					{companies.length > 0 && (
						<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
							{companies.map((company) => (
								<LazyRender key={company.id} minHeight={88} rootMargin="350px 0px">
									{() => (
										<Link
											to="/companies/$id"
											params={{ id: company.id }}
											preloadDelay={250}
											className="group cinema-surface hover:border-primary/50 hover:bg-card flex min-w-0 items-center gap-4 p-3 transition-[border-color,background-color]"
										>
											<div className="bg-background text-primary flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl">
												{company.imageId ? (
													<ApiImage
														fileId={company.imageId}
														cacheKey={company.updatedAt}
														alt=""
														width={128}
														aspectRatio={1}
														className="object-contain"
													/>
												) : (
													<Building2 className="size-6" aria-hidden="true" />
												)}
											</div>
											<div className="min-w-0 flex-1">
												<h3 className="text-foreground group-hover:text-primary truncate font-bold transition-colors">{company.name}</h3>
												{company.originalName && <p className="text-muted-foreground mt-1 truncate text-sm">{company.originalName}</p>}
											</div>
											<ArrowRight
												className="text-muted-foreground group-hover:text-primary size-4 shrink-0 transition-transform group-hover:translate-x-1"
												aria-hidden="true"
											/>
										</Link>
									)}
								</LazyRender>
							))}
						</div>
					)}
					{hasNextPage && (
						<div className="mt-6 flex justify-center">
							<Button type="button" variant="outline" disabled={isFetchingNextPage} onClick={() => detach(fetchNextPage())}>
								{isFetchingNextPage ? <Spinner /> : null}
								{m.web_companies_load_more()}
							</Button>
						</div>
					)}
				</section>
			</main>
		</div>
	);
}
