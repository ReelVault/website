import type { UseQueryResult } from "@tanstack/react-query";
import type { ComponentProps, ReactNode } from "react";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { PosterRow, PosterRowSkeleton } from "@/components/cards/poster-row";
import { detach } from "@/lib/detach";

type RailQuery = Pick<UseQueryResult, "isPending" | "isError" | "error" | "refetch" | "data">;

interface DashboardCarouselProps {
	items: ComponentProps<typeof PosterRow>["items"];
	/** Drives the skeleton while loading and the error state; the items come from the same query. */
	query: RailQuery;
	errorTitle: string;
	errorDescription?: ReactNode;
	emptyTitle: string;
	emptyDescription: string;
}

/** A horizontal row of title cards with the loading, error and empty states of its query. */
export function DashboardCarousel({ items, query, errorTitle, errorDescription, emptyTitle, emptyDescription }: DashboardCarouselProps) {
	if (query.isPending) return <PosterRowSkeleton />;

	if (query.isError && query.data === undefined) {
		return <AppErrorState title={errorTitle} description={errorDescription} error={query.error} onRetry={() => detach(query.refetch())} />;
	}

	if (items.length === 0) return <AppEmptyState title={emptyTitle} description={emptyDescription} />;

	return <PosterRow items={items} />;
}
