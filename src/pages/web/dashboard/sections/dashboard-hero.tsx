import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useEffect } from "react";
import { reelvault } from "@/client/client";
import { useDiscovery } from "@/client/hooks/use-discovery";
import { mePlaybackKeys } from "@/client/utils/query-keys";
import { AppErrorState } from "@/components/app-states";
import { SimpleAnimation } from "@/components/simple-animation";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { getMetadataBackdrop } from "@/utils/metadata-utils";
import { HeroSlideIndicator } from "../components/hero-slide-indicator";
import { useHeroRotator } from "../hooks/use-hero-rotator";
import { DashboardHeroBackdrop } from "./dashboard-hero-backdrop";
import { DashboardHeroEmpty } from "./dashboard-hero-empty";
import { DashboardHeroInfo } from "./dashboard-hero-info";
import { DashboardHeroSkeleton } from "./dashboard-hero-skeleton";

export default function DashboardHero() {
	const { discoverQuery, discoverView } = useDiscovery();
	const recommendations = discoverView?.recommendations ?? [];

	const trending = discoverView?.trending ?? [];
	const items = (recommendations.length > 0 ? recommendations : trending).slice(0, 5);
	const itemsKey = items.map((item) => item.id).join(",");
	const { current, goTo, revision, autoRotate, durationMs } = useHeroRotator({ length: items.length, itemsKey });

	// Warm every slide's smart-play suggestion in one parallel wave so slide
	// rotation reads the cache instead of firing a request per rotation.
	const queryClient = useQueryClient();
	const slideIds = items.map((item) => item.id).join(",");
	useEffect(() => {
		if (!slideIds) return;
		detach(async () => {
			// One parallel wave — a serial loop made each later slide wait for the
			// previous request's full round-trip on slow links.
			await Promise.allSettled(
				slideIds.split(",").map((metadataId) =>
					queryClient.query({
						queryKey: mePlaybackKeys.suggestions(metadataId),
						queryFn: () => reelvault.me.getPlaybackSuggestions(metadataId),
						staleTime: 5 * 60 * 1000,
					}),
				),
			);
		});
	}, [queryClient, slideIds]);

	if (discoverQuery.isPending) {
		return (
			<section className="relative h-[82svh] min-h-120 overflow-hidden lg:h-screen lg:min-h-150">
				<DashboardHeroSkeleton />
			</section>
		);
	}

	if (discoverQuery.isError) {
		return (
			<section className="relative h-[82svh] min-h-120 overflow-hidden lg:h-screen lg:min-h-150">
				<div className="flex h-full items-center justify-center p-6">
					<AppErrorState
						title={m.web_recommendations_fetch_failed_short()}
						description={null}
						onRetry={() => {
							detach(discoverQuery.refetch());
						}}
					/>
				</div>
			</section>
		);
	}

	if (items.length === 0) return <DashboardHeroEmpty onRetry={() => discoverQuery.refetch()} />;

	const activeItem = items[current];
	if (!activeItem) return null;

	const nextIndex = items.length > 1 ? (current + 1) % items.length : current;

	return (
		<section className="bg-background relative h-[82svh] min-h-120 overflow-hidden lg:h-screen lg:min-h-150">
			{/* Backdrops: crossfade, no remount. The rotator steps forward, so only
			the active and next slides stay mounted — the remaining backdrops are
			near-viewport-width downloads that first paint would never show. */}
			<div className="absolute inset-0">
				{items.map((item, index) => {
					if (index !== current && index !== nextIndex) return null;

					const backdrop = getMetadataBackdrop(item);

					return (
						<DashboardHeroBackdrop
							key={item.id}
							fileId={backdrop?.id}
							cacheKey={backdrop?.updatedAt}
							alt={item.title}
							isActive={index === current}
							priority={index === 0}
						/>
					);
				})}
			</div>

			{/* Overlays: rendered once, independent of the slide */}
			<div className="from-background via-background/80 to-background/20 absolute inset-0 bg-linear-to-r" />
			<div className="from-background via-background/20 max-lg:via-background/75 absolute inset-0 bg-linear-to-t to-transparent" />

			{/* Phones: content sits at the bottom (near the thumb and the slide dots); desktop centres it. */}
			{/* Full-bleed on purpose: the hero spans the screen like a streaming home page, not the content column. */}
			<div className="flex h-full items-end justify-start gap-12 px-5 pt-24 pb-16 sm:px-6 lg:items-center lg:px-24 lg:pt-0 lg:pb-0">
				{items.length > 1 && (
					<div className="z-50 hidden items-center justify-between gap-2 lg:flex">
						<div className="flex flex-col items-center gap-2">
							{items.map((item, index) => (
								<Button
									key={item.id}
									type="button"
									variant="ghost"
									size="icon-lg"
									onClick={() => goTo(index)}
									className="my-2 w-fit"
									aria-label={m.web_show_slide({ index1: index + 1 })}
									aria-pressed={index === current}
								>
									<HeroSlideIndicator
										active={index === current}
										autoRotate={autoRotate}
										orientation="vertical"
										durationMs={durationMs}
										resetKey={`${current}-${revision}`}
									/>
								</Button>
							))}
						</div>
					</div>
				)}

				<DashboardHeroInfo key={activeItem.id} metadata={activeItem} />
			</div>

			{/* Slide indicators — mobile/tablet: a horizontal row at the bottom */}
			{items.length > 1 && (
				<div className="absolute inset-x-0 bottom-5 z-50 flex justify-center gap-1 lg:hidden">
					{items.map((item, index) => (
						<Button
							key={item.id}
							type="button"
							variant="ghost"
							size="icon-lg"
							onClick={() => goTo(index)}
							className="w-fit"
							aria-label={m.web_show_slide({ index1: index + 1 })}
							aria-pressed={index === current}
						>
							<HeroSlideIndicator
								active={index === current}
								autoRotate={autoRotate}
								orientation="horizontal"
								durationMs={durationMs}
								resetKey={`${current}-${revision}`}
							/>
						</Button>
					))}
				</div>
			)}

			<SimpleAnimation delay={1000} className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 lg:block">
				<button
					type="button"
					onClick={() => window.scrollTo({ top: window.innerHeight, behavior: "smooth" })}
					className="focus-visible:ring-primary cursor-pointer rounded-md px-3 py-2 focus-visible:ring-2"
				>
					<div className="flex flex-col items-center gap-2">
						<span className="text-muted-foreground text-xs font-semibold">{m.web_discover_more()}</span>
						<ChevronDown className="text-muted-foreground size-5" aria-hidden="true" />
					</div>
				</button>
			</SimpleAnimation>
		</section>
	);
}
