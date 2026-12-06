import type { Top10Window } from "@reelvault/sdk/client";
import { useId, useState } from "react";
import { isTop10Window, useTop10 } from "@/client/hooks/use-top10";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { MetadataCard } from "@/components/cards/metadata-card";
import { PosterRowSkeleton } from "@/components/cards/poster-row";
import { Top10Rank } from "@/components/cards/top10-rank";
import { SectionHeading } from "@/components/section-heading";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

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

			{top10Query.isError && (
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

			{top10Query.isSuccess && top10Query.data.items.length > 0 && (
				// Fewer, wider cells than poster-shelf: each cell also holds the numeral beside the poster.
				<div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
					{top10Query.data.items.map(({ rank, plays, metadata }) => {
						const playLabel = m.web_top10_plays({ count: plays });

						return (
							<div key={metadata.id} className="group/rank @container relative">
								<Top10Rank rank={rank} />
								{/* The numeral area is 52% of the cell on mobile and 60% from sm; the poster starts there. */}
								<div className="pl-[52cqw] sm:pl-[60cqw]">
									<MetadataCard
										metadata={metadata}
										fluid
										hideGenres
										caption={playLabel}
										accessibleLabel={m.web_top10_card_aria({ rank: String(rank), plays: playLabel, title: metadata.title })}
									/>
								</div>
							</div>
						);
					})}
				</div>
			)}
		</section>
	);
}
