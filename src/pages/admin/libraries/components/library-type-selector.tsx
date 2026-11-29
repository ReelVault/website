import { Check, Clapperboard, Tv, Video } from "lucide-react";
import type { LocalLibraryType } from "@/client/local-libraries-api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";

interface LibraryTypeSelectorProps {
	value: LocalLibraryType;
	onChange: (value: LocalLibraryType) => void;
}

const TYPES = [
	{ value: "movies", label: () => m.web_watchlist_stats_movies(), icon: Clapperboard },
	{ value: "tv_shows", label: () => m.web_watchlist_stats_series(), icon: Tv },
	{ value: "local_videos", label: () => m.admin_libraries_type_local_videos(), icon: Video },
] as const;

/** Compact type choice: one line per option, with the selected state carried by the button itself. */
export function LibraryTypeSelector({ value, onChange }: LibraryTypeSelectorProps) {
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
							selected={selected}
							aria-pressed={selected}
							onClick={() => onChange(type.value)}
							className="h-auto min-h-11 justify-start gap-2 px-3 py-2"
						>
							<Icon className="text-primary size-4" />
							<span className="text-xs font-medium">{type.label()}</span>
							{selected && <Check className="text-primary ms-auto size-3.5" aria-hidden="true" />}
						</Button>
					);
				})}
			</div>
		</div>
	);
}
