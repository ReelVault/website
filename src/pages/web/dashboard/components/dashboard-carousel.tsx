import type { UseQueryResult } from "@tanstack/react-query";
import type { ComponentProps, ReactNode } from "react";

import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { PosterRow, PosterRowSkeleton } from "@/components/cards/poster-row";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

type RailQuery = Pick<UseQueryResult, "isPending" | "isError" | "error" | "refetch" | "data">;

interface DashboardCarouselProps {
	items: ComponentProps<typeof PosterRow>["items"];
	/** Accessible name of this shelf's carousel region. */
	label: string;
	/** Drives the skeleton while loading and the error state; the items come from the same query. */
	query: RailQuery;
	errorTitle: string;
	errorDescription?: ReactNode;
	emptyTitle: string;
	emptyDescription: string;
}

/** A horizontal row of title cards with the loading, error and empty states of its query. */
export function DashboardCarousel({
	items,
	label,
	query,
	errorTitle,
	errorDescription,
	emptyTitle,
	emptyDescription,
}: DashboardCarouselProps) {
	if (query.isPending) return <PosterRowSkeleton />;

	if (query.isError && query.data === undefined) {
		return <AppErrorState title={errorTitle} description={errorDescription} error={query.error} onRetry={() => detach(query.refetch())} />;
	}

	const content =
		items.length === 0 ? <AppEmptyState title={emptyTitle} description={emptyDescription} /> : <PosterRow items={items} label={label} />;
	if (!(query.isError && query.data !== undefined)) return content;

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-wrap items-center gap-3">
				<span className="text-destructive text-sm" role="status">
					{m.components_states_refresh_failed()}
				</span>
				<Button type="button" variant="outline" size="sm" onClick={() => detach(query.refetch())}>
					{m.common_try_again()}
				</Button>
			</div>
			{content}
		</div>
	);
}
