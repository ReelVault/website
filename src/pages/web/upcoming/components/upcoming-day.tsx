import { useId } from "react";
import type { UpcomingDayGroup } from "../utils/upcoming-calendar";
import { formatUpcomingDay } from "../utils/upcoming-calendar";
import { UpcomingCard } from "./upcoming-card";

/** A day keeps the server's item order, so the calendar never reorders the page. */
export function UpcomingDay({ group }: { group: UpcomingDayGroup }) {
	const headingId = useId();

	return (
		<section aria-labelledby={headingId} className="border-border/70 border-b py-6 last:border-b-0">
			<h2 id={headingId} className="text-foreground mb-4 text-lg font-semibold">
				{formatUpcomingDay(group.day)}
			</h2>
			<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
				{group.items.map((item) => (
					<UpcomingCard key={`${item.type}-${item.id}`} card={item} />
				))}
			</div>
		</section>
	);
}
