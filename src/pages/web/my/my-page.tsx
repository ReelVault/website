import { UserRound } from "lucide-react";
import { LazyRender } from "@/components/lazy-render";
import { usePageTitle } from "@/hooks/use-page-title";
import { m } from "@/paraglide/messages";
import {
	ComingUpSection,
	ContinueWatchingSection,
	DownloadsSection,
	HistorySection,
	RatedTitlesSection,
	WatchAgainSection,
	WatchlistSection,
} from "./sections/my-hub-sections";

const ROW_MIN_HEIGHT = 260;

/** Every section has its own query and mounts when it nears the viewport. */
export default function MyPage() {
	usePageTitle(m.navbar_my_reelvault());

	return (
		<div className="cinema-page">
			<main className="cinema-shell flex flex-col gap-12 pb-20">
				<header className="pt-4">
					<h1 className="cinema-title flex items-center gap-3">
						<UserRound className="size-7" aria-hidden="true" />
						{m.navbar_my_reelvault()}
					</h1>
					<p className="text-muted-foreground mt-2 max-w-2xl text-sm">{m.my_hub_description()}</p>
				</header>

				<LazyRender minHeight={ROW_MIN_HEIGHT}>{() => <ContinueWatchingSection />}</LazyRender>
				<LazyRender minHeight={ROW_MIN_HEIGHT}>{() => <WatchlistSection />}</LazyRender>
				<LazyRender minHeight={ROW_MIN_HEIGHT}>{() => <WatchAgainSection />}</LazyRender>
				<LazyRender minHeight={ROW_MIN_HEIGHT}>{() => <DownloadsSection />}</LazyRender>
				<LazyRender minHeight={ROW_MIN_HEIGHT}>{() => <HistorySection />}</LazyRender>
				<LazyRender minHeight={ROW_MIN_HEIGHT}>{() => <RatedTitlesSection />}</LazyRender>
				<LazyRender minHeight={ROW_MIN_HEIGHT}>{() => <ComingUpSection />}</LazyRender>
			</main>
		</div>
	);
}
