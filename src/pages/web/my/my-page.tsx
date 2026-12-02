import { UserRound } from "lucide-react";
import { LazyRender } from "@/components/lazy-render";
import { PageHeader } from "@/components/page-header";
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
			<PageHeader
				kicker={
					<>
						<UserRound className="size-4" aria-hidden="true" />
						{m.user_your_space()}
					</>
				}
				title={m.navbar_my_reelvault()}
				description={m.my_hub_description()}
			/>

			<main className="cinema-canvas flex flex-col gap-12 pb-20">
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
