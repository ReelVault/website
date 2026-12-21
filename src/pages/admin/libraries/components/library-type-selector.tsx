import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { Check, Clapperboard, Tv, Video } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";

interface LibraryTypeSelectorProps {
	value: LibraryWithRelations["type"];
	onChange: (value: LibraryWithRelations["type"]) => void;
}

const TYPES = [
	{
		value: "movies",
		label: () => m.web_watchlist_stats_movies(),
		description: () => m.admin_libraries_movies_catalog_description(),
		icon: Clapperboard,
	},
	{
		value: "tv_shows",
		label: () => m.web_watchlist_stats_series(),
		description: () => m.admin_libraries_tv_collections_description(),
		icon: Tv,
	},
	{
		value: "local_videos",
		label: () => m.admin_libraries_type_local_videos(),
		description: () => m.admin_libraries_local_videos_description(),
		icon: Video,
	},
] as const;

/** Compact type choice: one line per option and a single explanation for the
 * selected type, so the three cards do not take over the form. */
export function LibraryTypeSelector({ value, onChange }: LibraryTypeSelectorProps) {
	const selectedType = TYPES.find((type) => type.value === value) ?? TYPES[0];

	return (
		<div className="flex flex-col gap-2">
			<Label>{m.admin_libraries_content_type()}</Label>
			<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
				{TYPES.map((type) => {
					const Icon = type.icon;
					const selected = value === type.value;

					return (
						<Button
							key={type.value}
							type="button"
							variant="outline"
							size="sm-comfortable"
							selected={selected}
							aria-pressed={selected}
							onClick={() => onChange(type.value)}
							className="min-h-11 w-full"
						>
							<Icon />
							<span className="text-xs font-medium">{type.label()}</span>
							{selected && (
								<>
									<Check className="text-primary size-3.5" aria-hidden="true" />
									<span className="sr-only">{m.admin_libraries_selected()}</span>
								</>
							)}
						</Button>
					);
				})}
			</div>
			<p className="text-muted-foreground text-xs leading-relaxed">{selectedType.description()}</p>
		</div>
	);
}
