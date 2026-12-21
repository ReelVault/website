import { ChevronDown, Pause, Play } from "lucide-react";

import { useDiscoveryHero } from "@/client/hooks/use-discovery";
import { AppErrorState } from "@/components/app-states";
import { DecorAnchor } from "@/components/decor/decor-anchor";
import { SimpleAnimation } from "@/components/simple-animation";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { getMetadataBackdrop } from "@/utils/metadata-utils";
import { getScrollBehavior } from "@/utils/scroll-behavior";

import { HeroSlideIndicator } from "../components/hero-slide-indicator";
import { useHeroPlaybackPrefetch } from "../hooks/use-hero-playback-prefetch";
import { useHeroRotator } from "../hooks/use-hero-rotator";
import { DashboardHeroBackdrop } from "./dashboard-hero-backdrop";
import { DashboardHeroEmpty } from "./dashboard-hero-empty";
import { DashboardHeroInfo } from "./dashboard-hero-info";
import { DashboardHeroSkeleton } from "./dashboard-hero-skeleton";

function HeroRotationToggle({ isPaused, onToggle }: { isPaused: boolean; onToggle: () => void }) {
	return (
		<Button
			type="button"
			variant="outline"
			size="icon"
			onClick={onToggle}
			aria-label={isPaused ? m.web_hero_resume_rotation() : m.web_hero_pause_rotation()}
			aria-pressed={isPaused}
			className="bg-background/70 absolute right-4 bottom-5 z-50 backdrop-blur lg:right-8 lg:bottom-6"
		>
			{isPaused ? (
				<Play className="size-4 fill-current" aria-hidden="true" />
			) : (
				<Pause className="size-4 fill-current" aria-hidden="true" />
			)}
		</Button>
	);
}

function HeroRefreshFailedNote({ onRetry }: { onRetry: () => void }) {
	return (
		<div className="border-border bg-background/90 absolute inset-x-4 top-20 z-50 mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center justify-center gap-3 rounded-lg border px-3 py-2 shadow-lg backdrop-blur">
			<span className="text-destructive text-sm" role="status">
				{m.components_states_refresh_failed()}
			</span>
			<Button type="button" variant="outline" size="sm" onClick={onRetry}>
				{m.common_try_again()}
			</Button>
		</div>
	);
}

export default function DashboardHero() {
	const discoverQuery = useDiscoveryHero();
	const items = discoverQuery.data ?? [];
	const itemsKey = items.map((item) => item.id).join(",");
	const { current, goTo, revision, autoRotate, durationMs, canAutoRotate, isPaused, togglePause } = useHeroRotator({
		length: items.length,
		itemsKey,
	});

	const nextIndex = items.length > 1 ? (current + 1) % items.length : current;

	// Warm only the current and next slides' smart-play suggestions: rotation is
	// deterministic, so the remaining slides are requested when rotation reaches
	// them instead of competing with the visible hero on first paint.
	useHeroPlaybackPrefetch(items.length === 0 ? [] : [items[current]?.id, items[nextIndex]?.id].filter((id): id is string => Boolean(id)));

	if (discoverQuery.isPending) {
		return (
			<section className="relative h-[82svh] min-h-120 overflow-hidden lg:h-screen lg:min-h-150">
				<DashboardHeroSkeleton />
			</section>
		);
	}

	if (discoverQuery.isError && discoverQuery.data === undefined) {
		return (
			<section className="relative h-[82svh] min-h-120 overflow-hidden lg:h-screen lg:min-h-150">
				<h1 className="sr-only">{m.navbar_dashboard()}</h1>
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

	const refreshFailed = discoverQuery.isError;
	const retryRefresh = () => detach(discoverQuery.refetch());

	if (items.length === 0) {
		return (
			<div className="relative">
				{refreshFailed && <HeroRefreshFailedNote onRetry={retryRefresh} />}
				<DashboardHeroEmpty onRetry={() => discoverQuery.refetch()} />
			</div>
		);
	}

	const activeItem = items[current];
	if (!activeItem) return null;

	return (
		<section className="bg-background relative h-[82svh] min-h-120 overflow-hidden lg:h-screen lg:min-h-150">
			{refreshFailed && <HeroRefreshFailedNote onRetry={retryRefresh} />}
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
			<div className="cinema-canvas flex h-full items-end justify-start gap-12 pt-24 pb-16 lg:items-center lg:pt-0 lg:pb-0">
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

			{canAutoRotate && <HeroRotationToggle isPaused={isPaused} onToggle={togglePause} />}

			<DecorAnchor name="hero" />

			<SimpleAnimation delay={1000} className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 lg:block">
				<button
					type="button"
					onClick={() => window.scrollTo({ top: window.innerHeight, behavior: getScrollBehavior() })}
					className="cursor-pointer rounded-md px-3 py-2"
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
