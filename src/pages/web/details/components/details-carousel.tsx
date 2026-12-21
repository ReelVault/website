import type { ReactNode } from "react";

import { Carousel, type CarouselApi, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { m } from "@/paraglide/messages";

export function DetailsCarousel({
	items,
	initialIndex,
	label,
}: {
	items: Array<{
		key: string;
		children: ReactNode;
	}>;
	initialIndex?: number;
	label: string;
}) {
	const setApi = (api: CarouselApi) => {
		if (api && initialIndex !== undefined) api.scrollTo(initialIndex, true);
	};
	const hasInitialIndex = initialIndex !== undefined;

	return (
		<Carousel
			ariaLabel={label}
			opts={{
				align: hasInitialIndex ? "center" : "start",
				containScroll: hasInitialIndex ? false : "trimSnaps",
				dragFree: true,
				startIndex: initialIndex ?? 0,
			}}
			setApi={setApi}
			className="w-full"
		>
			<CarouselContent className="-ml-4">
				{items.map((item, index) => (
					<CarouselItem
						key={item.key}
						aria-label={m.common_slide_position({ current: index + 1, total: items.length })}
						className="basis-auto pl-4"
					>
						{item.children}
					</CarouselItem>
				))}
			</CarouselContent>
			<CarouselPrevious
				size="icon-lg"
				className="-left-5 hidden sm:flex"
				aria-label={label ? m.common_previous_slide_in({ label }) : undefined}
			/>
			<CarouselNext size="icon-lg" className="-right-5 hidden sm:flex" aria-label={label ? m.common_next_slide_in({ label }) : undefined} />
		</Carousel>
	);
}
