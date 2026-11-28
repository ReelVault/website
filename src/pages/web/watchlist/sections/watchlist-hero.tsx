import { Link } from "@tanstack/react-router";
import { Flame, Play } from "lucide-react";
import type { WatchlistItem } from "@/client/hooks/use-watchlist";
import { SimpleAnimation } from "@/components/simple-animation";
import { ApiImage } from "@/components/ui/api-image";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { getMetadataBackdrop } from "@/utils/metadata-utils";

export function WatchlistHero({ featuredItem }: { featuredItem: WatchlistItem }) {
	return (
		<SimpleAnimation direction="none" duration={300}>
			<div className="cinema-shell mb-10">
				<section className="border-border relative h-[min(34rem,46vh)] overflow-hidden rounded-2xl border">
					<ApiImage
						fileId={getMetadataBackdrop(featuredItem)?.id}
						cacheKey={getMetadataBackdrop(featuredItem)?.updatedAt}
						alt=""
						fill
						priority
						dim={50}
						className="object-cover"
					/>
					<div className="from-background via-background/60 absolute inset-0 bg-linear-to-t to-transparent" />

					<div className="relative flex h-full flex-col justify-end p-6 sm:p-8 lg:p-10">
						<p className="cinema-kicker">
							<Flame className="size-4" aria-hidden="true" /> {m.web_watchlist_hero_kicker()}
						</p>
						<h1 className="cinema-title mt-4 max-w-4xl">{featuredItem.title}</h1>
						<div className="mt-6 flex gap-4">
							<Button nativeButton={false} render={<Link to="/details/$id" params={{ id: featuredItem.id }} />} size="lg">
								<Play className="size-4 fill-current" data-icon="inline-start" aria-hidden="true" />
								{m.plugins_bug_reports_view_details()}
							</Button>
						</div>
					</div>
				</section>
			</div>
		</SimpleAnimation>
	);
}
