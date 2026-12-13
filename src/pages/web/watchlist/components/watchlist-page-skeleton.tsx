import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

export function WatchlistPageSkeleton() {
	return (
		<div className="cinema-page" role="status" aria-busy="true" aria-label={m.web_loading_watchlist()}>
			<div className="cinema-canvas mb-10">
				<section className="border-border relative h-[min(34rem,46vh)] overflow-hidden rounded-2xl border">
					<div className="relative flex h-full flex-col justify-end p-6 sm:p-8 lg:p-10">
						<div className="max-w-3xl space-y-4">
							<Skeleton className="h-4 w-36" />
							<Skeleton className="h-10 w-72 sm:h-14 sm:w-110" />
							<Skeleton className="h-11 w-44" />
						</div>
					</div>
				</section>
			</div>

			<div className="cinema-canvas">
				<div className="flex flex-col gap-10 lg:flex-row">
					<main id="main-content" tabIndex={-1} className="flex min-w-0 flex-1 flex-col gap-10">
						<div className="cinema-surface flex h-14 items-center justify-between p-2">
							<div className="flex gap-2">
								<Skeleton className="h-9 w-20" />
								<Skeleton className="h-9 w-20" />
								<Skeleton className="h-9 w-20" />
							</div>
							<Skeleton className="hidden h-5 w-24 sm:block" />
						</div>

						<div className="poster-shelf lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
							{["wl-1", "wl-2", "wl-3", "wl-4", "wl-5", "wl-6", "wl-7", "wl-8"].map((key) => (
								<div key={key} className="flex flex-col gap-3">
									<Skeleton className="aspect-2/3 w-full" />
									<div className="flex flex-col gap-1.5 px-1">
										<Skeleton className="h-4 w-3/4" />
										<Skeleton className="h-3 w-1/2" />
									</div>
								</div>
							))}
						</div>
					</main>

					<aside className="flex w-full shrink-0 flex-col gap-5 lg:w-80 xl:w-88">
						<div className="cinema-surface space-y-6 p-6 lg:p-7">
							<Skeleton className="h-6 w-36" />

							<div className="space-y-4">
								<div className="flex items-center gap-4">
									<Skeleton className="size-11" />
									<div className="space-y-1">
										<Skeleton className="h-3 w-12" />
										<Skeleton className="h-6 w-16" />
									</div>
								</div>
								<div className="grid grid-cols-2 gap-4 pt-2">
									<div className="space-y-1">
										<Skeleton className="h-3 w-12" />
										<Skeleton className="h-5 w-10" />
									</div>
									<div className="space-y-1">
										<Skeleton className="h-3 w-12" />
										<Skeleton className="h-5 w-10" />
									</div>
								</div>
							</div>

							<Skeleton className="h-10 w-full" />
						</div>

						<Skeleton className="h-24 w-full" />
					</aside>
				</div>
			</div>
		</div>
	);
}
