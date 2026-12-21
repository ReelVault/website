import type { ComponentProps, ReactNode } from "react";

import { LazyRender } from "@/components/lazy-render";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

import { MetadataCard } from "./metadata-card";
import { MetadataCardActionsProvider } from "./metadata-card-actions-provider";

type PosterRowItem = ComponentProps<typeof MetadataCard>["metadata"];

/** Row slots sized like `.poster-shelf` columns, so a scrolling row and a grid show posters at one scale. */
export const ROW_ITEM_CLASS = "basis-1/2 sm:basis-1/3 md:basis-1/4 lg:basis-1/5 xl:basis-1/6 2xl:basis-1/8";

/** The scrolling frame every poster row shares: arrows, drag and snap. Children are `CarouselItem`s. */
export function PosterCarousel({ label, children }: { label: string; children: ReactNode }) {
	return (
		<MetadataCardActionsProvider>
			<Carousel ariaLabel={label} opts={{ align: "start", dragFree: true, containScroll: "trimSnaps" }} className="w-full">
				<CarouselContent>{children}</CarouselContent>
				<CarouselPrevious size="icon-lg" className="-left-5 hidden sm:flex" />
				<CarouselNext size="icon-lg" className="-right-5 hidden sm:flex" />
			</Carousel>
		</MetadataCardActionsProvider>
	);
}

/** A horizontally scrolling row of title cards (dashboard shelves, details "more like this"). */
export function PosterRow({ items, label }: { items: PosterRowItem[]; label: string }) {
	return (
		<PosterCarousel label={label}>
			{items.map((item, index) => (
				<CarouselItem
					key={item.id}
					aria-label={m.common_slide_position({ current: index + 1, total: items.length })}
					className={ROW_ITEM_CLASS}
				>
					<LazyRender minHeight={320}>{() => <MetadataCard metadata={item} fluid />}</LazyRender>
				</CarouselItem>
			))}
		</PosterCarousel>
	);
}

const SKELETON_KEYS = ["one", "two", "three", "four", "five", "six"] as const;

/** Loading placeholder with the same slots as PosterRow: poster, title and year lines. */
export function PosterRowSkeleton({ label }: { label?: string }) {
	return (
		<div className="flex overflow-hidden" role="status" aria-label={label} aria-busy="true">
			{SKELETON_KEYS.map((key) => (
				<div key={key} className={`shrink-0 pl-4 first:pl-0 ${ROW_ITEM_CLASS}`}>
					<div className="flex flex-col gap-3">
						<Skeleton className="aspect-2/3 w-full" />
						<div className="flex flex-col gap-1.5 px-1">
							<Skeleton className="h-4 w-3/4" />
							<Skeleton className="h-3 w-1/2" />
						</div>
					</div>
				</div>
			))}
		</div>
	);
}
