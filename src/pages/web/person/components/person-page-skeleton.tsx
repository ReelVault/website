import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

/** Stats + filmography placeholders, shared by the whole-page skeleton and the loaded hero's pending section. */
export function PersonFilmographySkeleton() {
	return (
		<>
			<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
				<Skeleton className="col-span-2 h-36 md:col-span-2" />
				<Skeleton className="h-36" />
				<Skeleton className="h-36" />
			</div>

			<section className="flex flex-col gap-6">
				<div className="space-y-2">
					<Skeleton className="h-7 w-40" />
					<Skeleton className="h-4 w-60" />
				</div>

				<div className="poster-shelf xl:grid-cols-4">
					{["f-1", "f-2", "f-3", "f-4", "f-5", "f-6", "f-7", "f-8"].map((key) => (
						<div key={key} className="flex flex-col gap-3">
							<Skeleton className="aspect-2/3 w-full" />
							<div className="flex flex-col gap-1.5 px-1">
								<Skeleton className="h-4 w-3/4" />
								<Skeleton className="h-3 w-1/2" />
							</div>
						</div>
					))}
				</div>
			</section>
		</>
	);
}

export function PersonPageSkeleton() {
	return (
		<main id="main-content" tabIndex={-1} className="cinema-page" role="status" aria-label={m.web_loading_creator_profile()}>
			<div className="pointer-events-none absolute top-0 left-1/4 h-125 w-125 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--primary)_10%,transparent)_0%,transparent_70%)]" />

			<div className="cinema-shell flex flex-col gap-10 sm:gap-12">
				<div className="space-y-4">
					<Skeleton className="h-4 w-28" />
					<Skeleton className="h-12 w-72 sm:h-16 sm:w-110" />
				</div>

				<div className="flex flex-col gap-10 sm:gap-12 xl:flex-row xl:items-start">
					<div className="flex h-fit shrink-0 flex-col gap-6 xl:w-80">
						<div className="mx-auto w-full max-w-70 xl:max-w-none">
							<Skeleton className="aspect-3/4 w-full" />
						</div>

						<div className="grid grid-cols-2 gap-3">
							<Skeleton className="h-20" />
							<Skeleton className="h-20" />
						</div>

						<div className="border-border/50 bg-card/60 space-y-3 rounded-xl border p-6">
							<Skeleton className="h-4 w-24" />
							<Skeleton className="h-4 w-full" />
							<Skeleton className="h-4 w-5/6" />
							<Skeleton className="h-4 w-3/4" />
						</div>
					</div>

					<div className="flex min-w-0 flex-1 flex-col gap-10 sm:gap-12">
						<PersonFilmographySkeleton />
					</div>
				</div>
			</div>
		</main>
	);
}
