import type { Top10Window } from "@reelvault/sdk/client";
import { useId, useState } from "react";

import { isTop10Window, useTop10 } from "@/client/hooks/use-top10";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { MetadataCard } from "@/components/cards/metadata-card";
import { PosterCarousel, PosterRowSkeleton } from "@/components/cards/poster-row";
import { Top10Rank } from "@/components/cards/top10-rank";
import { SectionHeading } from "@/components/section-heading";
import { CarouselItem } from "@/components/ui/carousel";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

/**
 * Carousel item for one Top 10 title: the cell is 1.48 poster widths (numeral room + poster), so the
 * basis is 1.48 times the poster-shelf slot at each breakpoint, plus the item's 16px left padding.
 */
const TOP10_ITEM_CLASS =
	"basis-[calc(74%_+_16px)] sm:basis-[calc(49.33%_+_16px)] md:basis-[calc(37%_+_16px)] lg:basis-[calc(29.6%_+_16px)] xl:basis-[calc(24.67%_+_16px)] 2xl:basis-[calc(18.5%_+_16px)]";

/** Ranking, order and play counts all come from the server; the row only renders them. */
export function Top10Row() {
	const headingId = useId();
	const [period, setWindow] = useState<Top10Window>("week");
	const top10Query = useTop10(period);

	const onWindowChange = (value: string[]) => {
		const next = value[0];
		if (isTop10Window(next)) setWindow(next);
	};

	const toggle = (
		<ToggleGroup
			multiple={false}
			value={[period]}
			onValueChange={onWindowChange}
			aria-label={m.web_top10_window_toggle()}
			variant="outline"
			size="sm"
		>
			<ToggleGroupItem value="week" size="sm">
				{m.web_top10_week()}
			</ToggleGroupItem>
			<ToggleGroupItem value="month" size="sm">
				{m.web_top10_month()}
			</ToggleGroupItem>
		</ToggleGroup>
	);

	return (
		<section aria-labelledby={headingId} className="flex flex-col gap-7">
			<SectionHeading
				id={headingId}
				title={m.web_top10_title()}
				description={period === "week" ? m.web_top10_description_week() : m.web_top10_description_month()}
				action={toggle}
			/>

			{top10Query.isPending && <PosterRowSkeleton label={m.web_top10_loading()} />}

			{top10Query.isError && top10Query.data === undefined && (
				<AppErrorState
					className="max-w-xl"
					title={m.web_top10_error_title()}
					description={m.web_top10_error_description()}
					error={top10Query.error}
					onRetry={() => {
						detach(top10Query.refetch());
					}}
				/>
			)}

			{top10Query.isSuccess && top10Query.data.items.length === 0 && (
				<AppEmptyState className="max-w-xl" title={m.web_top10_empty_title()} description={m.web_top10_empty_description()} />
			)}

			{top10Query.data !== undefined && top10Query.data.items.length > 0 && (
				// Each item is the numeral room plus a poster (cell = 1.48 poster widths, see top10-rank), so the
				// posters come out close to the size of a poster-shelf card at each breakpoint.
				<PosterCarousel label={m.web_top10_title()}>
					{top10Query.data.items.map(({ rank, plays, metadata }, index) => {
						const playLabel = m.web_top10_plays({ count: plays });

						return (
							<CarouselItem
								key={metadata.id}
								aria-label={m.common_slide_position({ current: index + 1, total: top10Query.data.items.length })}
								className={TOP10_ITEM_CLASS}
							>
								<div className="group/rank @container relative">
									<Top10Rank rank={rank} />
									{/* The numeral room is 48 of the cell's 148 units (32.43%); the poster takes the other 100. */}
									<div className="pl-[32.43%]">
										<MetadataCard
											metadata={metadata}
											fluid
											hideGenres
											caption={playLabel}
											accessibleLabel={m.web_top10_card_aria({ rank: String(rank), plays: playLabel, title: metadata.title })}
										/>
									</div>
								</div>
							</CarouselItem>
						);
					})}
				</PosterCarousel>
			)}
		</section>
	);
}
