import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

export function CollectionByIdSkeleton() {
	return (
		<main
			id="main-content"
			tabIndex={-1}
			className="cinema-page pt-(--sticky-top) xl:pt-(--sticky-top)"
			role="status"
			aria-busy="true"
			aria-label={m.web_loading_collection()}
		>
			<section className="border-border relative min-h-[46svh] border-b lg:min-h-[56vh]">
				<div className="bg-card absolute inset-0 overflow-hidden">
					<div className="from-background via-background/65 to-background/10 absolute inset-0 bg-linear-to-t" />
					<div className="from-background via-background/40 absolute inset-0 bg-linear-to-r to-transparent" />
				</div>

				<div className="cinema-canvas relative flex min-h-[46svh] flex-col justify-end py-10 lg:min-h-[56vh] lg:py-16">
					<div className="max-w-3xl space-y-4">
						<Skeleton className="h-4 w-32" />
						<Skeleton className="h-10 w-72 sm:h-14 sm:w-110" />
						<Skeleton className="h-4.5 w-full max-w-lg" />
						<div className="flex flex-wrap gap-3 pt-4">
							<Skeleton className="h-10 w-48" />
							<Skeleton className="h-10 w-36" />
						</div>
					</div>
				</div>
			</section>

			<CollectionTimelineSkeleton />
		</main>
	);
}

export function CollectionTimelineSkeleton() {
	return (
		<div className="cinema-canvas py-10 lg:py-24" role="status" aria-busy="true" aria-label={m.web_loading_collection()}>
			<div className="mb-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
				<div className="space-y-2">
					<Skeleton className="h-7 w-48" />
					<Skeleton className="h-4 w-72" />
				</div>
				<Skeleton className="h-10 w-24" />
			</div>

			<div className="space-y-16">
				<article className="cinema-surface grid gap-8 p-6 sm:p-8 lg:grid-cols-[18rem_1fr] lg:items-center lg:gap-14 2xl:p-10">
					<div className="mx-auto w-56 sm:w-64 lg:mx-0 lg:w-full">
						<Skeleton className="aspect-2/3 w-full" />
					</div>

					<div className="min-w-0 space-y-4">
						<Skeleton className="h-4 w-28" />
						<Skeleton className="h-10 w-3/4 max-w-2xl" />
						<Skeleton className="h-4 w-44" />
						<div className="space-y-2 pt-2">
							<Skeleton className="h-4 w-full max-w-3xl" />
							<Skeleton className="h-4 w-4/5 max-w-2xl" />
						</div>
						<Skeleton className="h-4 w-32" />
					</div>
				</article>

				<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
					{["item-2", "item-3", "item-4", "item-5", "item-6"].map((key) => (
						<div key={key}>
							<Skeleton className="aspect-video w-full" />
							<Skeleton className="mt-3 h-4 w-40" />
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
