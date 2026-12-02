import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

export function InsightsSkeleton() {
	return (
		<div className="relative space-y-6" role="status" aria-busy="true" aria-label={m.components_states_loading()}>
			<div className="grid auto-rows-45 grid-cols-1 gap-6 md:grid-cols-6 lg:grid-cols-12">
				<Skeleton className="col-span-1 row-span-2 md:col-span-4 lg:col-span-8" />
				<Skeleton className="col-span-1 row-span-2 md:col-span-2 lg:col-span-4" />
				<Skeleton className="col-span-1 row-span-1 md:col-span-3 lg:col-span-5" />
				<Skeleton className="col-span-1 row-span-1 md:col-span-3 lg:col-span-7" />
			</div>
		</div>
	);
}
