import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

/** Shell-shaped placeholder while a lazy route layout chunk is loading. */
export function RouteLayoutSkeleton() {
	return (
		<div className="flex min-h-svh flex-col gap-4 p-4 sm:p-6" role="status" aria-label={m.components_states_loading()} aria-busy="true">
			<Skeleton className="h-12 w-full" />
			<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
				<Skeleton className="h-48 w-full" />
				<Skeleton className="h-48 w-full" />
				<Skeleton className="h-48 w-full" />
				<Skeleton className="h-48 w-full" />
			</div>
		</div>
	);
}
