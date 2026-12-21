import { Link } from "@tanstack/react-router";
import { CalendarClock } from "lucide-react";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { m } from "@/paraglide/messages";

/** Bell shortcut into the server-filtered library view; the count comes from the server page envelope. */
export function NewIn7DaysEntry({
	libraryId,
	libraryType,
	count,
}: {
	libraryId: string;
	libraryType: "movies" | "tv_shows";
	count: number | undefined;
}) {
	return (
		<DropdownMenuItem
			closeOnClick
			render={
				<Link
					to={libraryType === "movies" ? "/movies/$id" : "/series/$id"}
					params={{ id: libraryId }}
					search={{ newIn7Days: "true" }}
					// A fresh marker remounts the filters even when that library is already open.
					state={(prev) => ({ ...prev, libraryPreset: `new-in-7-days:${Date.now()}` })}
				/>
			}
		>
			<CalendarClock className="text-primary size-4" aria-hidden="true" />
			<span className="min-w-0 flex-1">{m.web_nav_new_in_7_days()}</span>
			{count !== undefined && <span className="text-muted-foreground text-xs tabular-nums">{m.common_items_count({ count })}</span>}
		</DropdownMenuItem>
	);
}
