import type { WrappedInsights } from "@reelvault/sdk";
import { Clock, Film, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";

interface WrappedPersonalitySlideProps {
	data: WrappedInsights;
	personalityTitle: string;
	personalityDescription: string;
}

export function WrappedPersonalitySlide({ data, personalityTitle, personalityDescription }: WrappedPersonalitySlideProps) {
	return (
		<div className="fade-in zoom-in-95 animate-in flex flex-col items-center justify-center space-y-8 py-2 text-center duration-300">
			<div className="relative">
				<div
					className="via-primary/30 from-warning/30 to-info/30 absolute -inset-4 rounded-full bg-linear-to-r opacity-70 blur-xl"
					aria-hidden="true"
				/>
				<div className="from-card via-background to-card border-border relative flex size-28 items-center justify-center rounded-3xl border bg-linear-to-tr text-6xl shadow-2xl sm:size-32">
					{data.viewerPersonality.badge}
				</div>
			</div>

			<div className="space-y-2">
				<Badge weight="bold" variant="warning">
					{m.user_viewer_personality()}
				</Badge>
				<h3 className="text-foreground text-3xl font-black tracking-tight sm:text-5xl">{personalityTitle}</h3>
				<p className="text-muted-foreground mx-auto max-w-xl text-sm leading-relaxed font-medium sm:text-base">{personalityDescription}</p>
			</div>

			<div className="grid w-full grid-cols-1 gap-4 pt-4 sm:grid-cols-3">
				<div className="border-border/70 bg-card/60 flex flex-col items-center justify-center rounded-2xl border p-5 shadow-sm">
					<Clock className="text-primary mb-2 size-6" aria-hidden="true" />
					<p className="text-muted-foreground text-xs font-bold">{m.user_total_time()}</p>
					<p className="text-primary mt-1 text-3xl font-black tabular-nums">{m.user_total_days({ count: data.totalDays })}</p>
					<p className="text-muted-foreground text-xs tabular-nums">{m.user_total_watch_minutes({ count: data.totalMinutes })}</p>
				</div>

				<div className="border-border/70 bg-card/60 flex flex-col items-center justify-center rounded-2xl border p-5 shadow-sm">
					<Film className="text-foreground mb-2 size-6" aria-hidden="true" />
					<p className="text-muted-foreground text-xs font-bold">{m.components_search_titles_heading()}</p>
					<p className="text-foreground mt-1 text-3xl font-black tabular-nums">{data.titlesWatched}</p>
					<p className="text-muted-foreground text-xs">{m.user_different_items()}</p>
				</div>

				<div className="border-border/70 bg-card/60 flex flex-col items-center justify-center rounded-2xl border p-5 shadow-sm">
					<Play className="text-success mb-2 size-6 fill-current" aria-hidden="true" />
					<p className="text-muted-foreground text-xs font-bold">{m.user_total_plays()}</p>
					<p className="text-success mt-1 text-3xl font-black tabular-nums">{data.moviesWatchedCount + data.episodesWatchedCount}</p>
					<p className="text-muted-foreground text-xs">{m.user_sessions_total()}</p>
				</div>
			</div>
		</div>
	);
}
