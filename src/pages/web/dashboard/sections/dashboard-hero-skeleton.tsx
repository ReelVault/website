import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

export function DashboardHeroSkeleton() {
	return (
		<div
			className="bg-background relative h-[88svh] w-full overflow-hidden lg:h-screen lg:min-h-150"
			role="status"
			aria-label={m.web_loading_recommendations()}
		>
			<div className="from-background via-background/40 to-background/10 absolute inset-0 bg-linear-to-t" />
			<div className="from-background via-background/60 absolute inset-0 bg-linear-to-r to-transparent" />

			<div className="relative flex h-full items-center px-5 sm:px-6 lg:px-24">
				<div className="flex max-w-4xl flex-col items-start gap-6 md:gap-8">
					<div className="flex flex-wrap items-center gap-3">
						<Skeleton className="h-8 w-20" />
						<Skeleton className="h-8 w-20" />
						<Skeleton className="h-8 w-16" />
					</div>

					<div className="space-y-3">
						<Skeleton className="h-12 w-full max-w-80 sm:h-16 sm:max-w-130 md:h-20 md:max-w-160" />
						<Skeleton className="h-8 w-48 sm:h-10 sm:w-72" />
					</div>

					<div className="w-full max-w-xl space-y-2.5">
						<Skeleton className="h-4.5 w-full" />
						<Skeleton className="h-4.5 w-5/6" />
						<Skeleton className="h-4.5 w-2/3" />
					</div>

					<div className="flex flex-wrap items-center gap-4 pt-2">
						<Skeleton className="h-11 w-44" />
						<Skeleton className="h-11 w-32" />
					</div>
				</div>
			</div>
		</div>
	);
}
