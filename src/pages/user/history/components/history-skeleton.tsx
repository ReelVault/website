import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

const SKELETON_KEYS = ["one", "two", "three", "four", "five", "six", "seven", "eight"] as const;

export function HistorySkeleton() {
	return (
		<div className="flex flex-col gap-10 pb-10" role="status" aria-busy="true" aria-label={m.components_states_loading()}>
			<div className="flex flex-col gap-4">
				<Skeleton className="h-6 w-32" />
				<Skeleton className="h-16 w-64" />
			</div>
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
				{SKELETON_KEYS.map((key) => (
					<Skeleton key={key} className="h-44" />
				))}
			</div>
		</div>
	);
}
