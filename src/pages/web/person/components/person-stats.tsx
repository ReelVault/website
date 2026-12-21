import { Calendar, Clapperboard, Star } from "lucide-react";

import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { getYearValue } from "@/utils/date-utils";
import { formatRating } from "@/utils/format-utils";

import type { PersonMetadataItem } from "./person-filmography-list";

export function PersonStats({ metadata }: { metadata: PersonMetadataItem[] }) {
	const rated = metadata.filter((item) => item.rating !== undefined);
	const averageRating = rated.length > 0 ? rated.reduce((sum, item) => sum + (item.rating?.avgScore ?? 0), 0) / rated.length : null;
	const debutYear = metadata.reduce<number | null>((year, item) => {
		const itemYear = getYearValue(item.releaseDate);

		return itemYear !== null && (year === null || itemYear < year) ? itemYear : year;
	}, null);

	return (
		<section className="grid grid-cols-2 gap-4 md:grid-cols-4">
			<Card variant="accent" padding="none" className="col-span-2 md:col-span-2">
				<div className="flex flex-col justify-center p-8">
					<Clapperboard aria-hidden="true" className="text-primary mb-4 size-8" />
					<p className="text-foreground text-5xl font-black">{metadata.length}</p>
					<p className="text-muted-foreground text-sm">{m.web_body_of_work_titles()}</p>
				</div>
			</Card>
			<Card variant="subtle" padding="none">
				<div className="flex flex-col items-center justify-center p-8 text-center">
					<Star aria-hidden="true" className="fill-warning text-warning mb-2 size-6" />
					<p className="text-foreground text-2xl font-black">
						{averageRating == null ? m.common_not_available() : formatRating(averageRating)}
					</p>
					<p className="text-muted-foreground text-sm">{m.web_average_rating()}</p>
				</div>
			</Card>
			<Card variant="subtle" padding="none">
				<div className="flex flex-col items-center justify-center p-8 text-center">
					<Calendar aria-hidden="true" className="text-primary mb-2 size-6" />
					<p className="text-foreground text-2xl font-black">{debutYear ?? m.common_not_available()}</p>
					<p className="text-muted-foreground text-sm">{m.web_first_title()}</p>
				</div>
			</Card>
		</section>
	);
}
