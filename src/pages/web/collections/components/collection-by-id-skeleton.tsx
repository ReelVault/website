import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

export function CollectionByIdSkeleton() {
	return (
		<div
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

			<main className="cinema-canvas py-10 lg:py-24">
				<div className="mb-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
					<div className="space-y-2">
						<Skeleton className="h-7 w-48" />
						<Skeleton className="h-4 w-72" />
					</div>
					<Skeleton className="h-10 w-24" />
				</div>

				<div className="space-y-12">
					{["item-1", "item-2", "item-3"].map((key) => (
						<article key={key} className="border-border/70 grid gap-8 border-b pb-12 lg:grid-cols-[13rem_1fr] lg:gap-10">
							<div className="flex justify-center lg:justify-start">
								<Skeleton className="aspect-2/3 w-52" />
							</div>

							<div className="min-w-0 space-y-4 lg:pt-3">
								<div className="flex items-center gap-3">
									<Skeleton className="h-4 w-12" />
									<Skeleton className="h-4 w-16" />
									<Skeleton className="h-5 w-14" />
								</div>
								<Skeleton className="h-9 w-3/4 max-w-md" />
								<div className="space-y-2">
									<Skeleton className="h-4 w-full max-w-xl" />
									<Skeleton className="h-4 w-4/5 max-w-lg" />
								</div>
								<Skeleton className="h-4 w-32" />
							</div>
						</article>
					))}
				</div>
			</main>
		</div>
	);
}
