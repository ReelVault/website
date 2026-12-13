import { PosterRowSkeleton } from "@/components/cards/poster-row";
import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

export function DetailsPageSkeleton() {
	return (
		<main id="main-content" tabIndex={-1} className="cinema-page" role="status" aria-label={m.web_loading_details()}>
			<div className="relative lg:min-h-[80vh]">
				<div className="bg-card absolute inset-x-0 -top-20 bottom-0 overflow-hidden xl:-top-28">
					<div className="from-background via-background/70 to-background/20 absolute inset-0 bg-linear-to-t" />
					<div className="from-background via-background/50 absolute inset-0 bg-linear-to-r to-transparent" />
				</div>

				<div className="cinema-canvas pb-12">
					<div className="flex flex-col gap-8 md:flex-row md:items-end md:gap-10 lg:gap-16">
						<div className="mx-auto w-48 shrink-0 sm:w-56 md:mx-0 lg:w-64">
							<Skeleton className="aspect-2/3 w-full" />
						</div>

						<div className="flex min-w-0 flex-1 flex-col items-start gap-4">
							<div className="flex flex-wrap items-center gap-2">
								<Skeleton className="h-6 w-16" />
								<Skeleton className="h-6 w-16" />
								<Skeleton className="h-6 w-12" />
								<Skeleton className="h-6 w-20" />
							</div>

							<Skeleton className="h-10 w-full max-w-xl sm:h-14" />

							<Skeleton className="h-5 w-72" />

							<div className="w-full max-w-2xl space-y-2 py-2">
								<Skeleton className="h-4 w-full" />
								<Skeleton className="h-4 w-11/12" />
								<Skeleton className="h-4 w-3/4" />
							</div>

							<div className="flex flex-wrap items-center gap-3 pt-2">
								<Skeleton className="h-11 w-40" />
								<Skeleton className="h-11 w-36" />
								<Skeleton className="h-11 w-28" />
							</div>
						</div>
					</div>
				</div>
			</div>

			<div className="cinema-canvas flex flex-col gap-16 pt-16 lg:gap-24">
				{["similar", "actor"].map((key) => (
					<div key={key} className="flex flex-col gap-6">
						<Skeleton className="h-8 w-56" />
						<PosterRowSkeleton />
					</div>
				))}
			</div>
		</main>
	);
}
