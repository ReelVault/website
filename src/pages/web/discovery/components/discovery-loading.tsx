import { Skeleton } from "@/components/ui/skeleton";

import { m } from "@/paraglide/messages";

const DISCOVERY_SKELETONS = ["one", "two", "three", "four", "five", "six"] as const;

export function DiscoveryLoading() {
	return (
		<div className="poster-shelf mt-12" role="status" aria-busy="true" aria-label={m.components_states_loading()}>
			{DISCOVERY_SKELETONS.map((key) => (
				<Skeleton key={key} className="aspect-2/3 w-full" />
			))}
		</div>
	);
}
