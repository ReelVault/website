import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

const SKELETON_KEYS = ["one", "two", "three"] as const;

export function NotificationsLoading() {
	return (
		<div className="flex flex-col gap-4" role="status" aria-busy="true" aria-label={m.components_states_loading()}>
			{SKELETON_KEYS.map((id) => (
				<Skeleton key={id} className="h-28" />
			))}
		</div>
	);
}
