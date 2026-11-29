import { cn } from "cn";
import { Check, Clapperboard, Tv, Video } from "lucide-react";
import type { LocalLibraryType } from "@/client/local-libraries-api";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";

interface LibraryTypeSelectorProps {
	value: LocalLibraryType;
	onChange: (value: LocalLibraryType) => void;
}

export function LibraryTypeSelector({ value, onChange }: LibraryTypeSelectorProps) {
	return (
		<div className="flex flex-col gap-2.5">
			<Label>{m.admin_libraries_content_type()}</Label>
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<button
					type="button"
					onClick={() => onChange("movies")}
					className={cn(
						"relative flex cursor-pointer items-start gap-4 rounded-xl border p-4 text-left transition-[border-color,background-color,color,box-shadow]",
						value === "movies"
							? "border-primary bg-primary/10 ring-primary shadow-xs ring-1"
							: "border-border bg-card/60 hover:border-border/80 hover:bg-muted/40",
					)}
				>
					<div
						className={cn(
							"flex size-10 shrink-0 items-center justify-center rounded-lg border font-semibold",
							value === "movies" ? "border-primary/30 bg-primary/20 text-primary" : "border-border bg-muted/60 text-muted-foreground",
						)}
					>
						<Clapperboard className="size-5" />
					</div>
					<div className="flex flex-1 flex-col gap-0.5">
						<div className="flex items-center justify-between">
							<span className="text-foreground text-base font-semibold">{m.web_watchlist_stats_movies()}</span>
							{value === "movies" && (
								<Badge variant="default" size="compact">
									<Check className="size-3" />
									<span>{m.admin_libraries_selected()}</span>
								</Badge>
							)}
						</div>
						<p className="text-muted-foreground text-xs leading-relaxed">{m.admin_libraries_movies_catalog_description()}</p>
					</div>
				</button>

				<button
					type="button"
					onClick={() => onChange("tv_shows")}
					className={cn(
						"relative flex cursor-pointer items-start gap-4 rounded-xl border p-4 text-left transition-[border-color,background-color,color,box-shadow]",
						value === "tv_shows"
							? "border-primary bg-primary/10 ring-primary shadow-xs ring-1"
							: "border-border bg-card/60 hover:border-border/80 hover:bg-muted/40",
					)}
				>
					<div
						className={cn(
							"flex size-10 shrink-0 items-center justify-center rounded-lg border font-semibold",
							value === "tv_shows" ? "border-primary/30 bg-primary/20 text-primary" : "border-border bg-muted/60 text-muted-foreground",
						)}
					>
						<Tv className="size-5" />
					</div>
					<div className="flex flex-1 flex-col gap-0.5">
						<div className="flex items-center justify-between">
							<span className="text-foreground text-base font-semibold">{m.web_watchlist_stats_series()}</span>
							{value === "tv_shows" && (
								<Badge variant="default" size="compact">
									<Check className="size-3" />
									<span>{m.admin_libraries_selected()}</span>
								</Badge>
							)}
						</div>
						<p className="text-muted-foreground text-xs leading-relaxed">{m.admin_libraries_tv_collections_description()}</p>
					</div>
				</button>

				<button
					type="button"
					onClick={() => onChange("local_videos")}
					className={cn(
						"relative flex cursor-pointer items-start gap-4 rounded-xl border p-4 text-left transition-[border-color,background-color,color,box-shadow]",
						value === "local_videos"
							? "border-primary bg-primary/10 ring-primary shadow-xs ring-1"
							: "border-border bg-card/60 hover:border-border/80 hover:bg-muted/40",
					)}
				>
					<div
						className={cn(
							"flex size-10 shrink-0 items-center justify-center rounded-lg border font-semibold",
							value === "local_videos" ? "border-primary/30 bg-primary/20 text-primary" : "border-border bg-muted/60 text-muted-foreground",
						)}
					>
						<Video className="size-5" />
					</div>
					<div className="flex flex-1 flex-col gap-0.5">
						<div className="flex items-center justify-between">
							<span className="text-foreground text-base font-semibold">{m.admin_libraries_type_local_videos()}</span>
							{value === "local_videos" && (
								<Badge variant="default" size="compact">
									<Check className="size-3" />
									<span>{m.admin_libraries_selected()}</span>
								</Badge>
							)}
						</div>
						<p className="text-muted-foreground text-xs leading-relaxed">{m.admin_libraries_local_videos_description()}</p>
					</div>
				</button>
			</div>
		</div>
	);
}
