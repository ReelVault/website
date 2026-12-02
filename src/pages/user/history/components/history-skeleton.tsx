import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

const SKELETON_KEYS = ["one", "two", "three", "four", "five", "six", "seven", "eight"] as const;

export function HistorySkeleton() {
	return (
		<div
			className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
			role="status"
			aria-busy="true"
			aria-label={m.components_states_loading()}
		>
			{SKELETON_KEYS.map((key) => (
				<Skeleton key={key} className="h-44" />
			))}
		</div>
	);
}
