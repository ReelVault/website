import { useContinueWatching } from "@/client/hooks/use-continue-watching";
import { ContinueWatchingCard } from "@/components/cards/continue-watching-card";
import { SectionHeading } from "@/components/section-heading";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

export default function DashboardContinueWatching() {
	const { items, resetProgress, resettingMediaFileId, dismiss, dismissingMetadataId, markAsWatched, markingMediaFileId } =
		useContinueWatching();

	if (items.length === 0) return null;

	return (
		<section className="flex flex-col gap-6">
			<SectionHeading title={m.web_row_continue_watching()} />

			<div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 scrollbar-none gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
				{items.map((item) => (
					<div key={item.mediaFileId} className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-0.5rem)] lg:w-[calc((100%-2rem)/3)]">
						<ContinueWatchingCard
							item={item}
							isResetting={resettingMediaFileId === item.mediaFileId}
							onReset={(mediaFileId) => {
								detach(resetProgress(mediaFileId));
							}}
							isDismissing={dismissingMetadataId === item.metadata.id}
							onDismiss={(metadataId) => {
								detach(dismiss(metadataId));
							}}
							isMarkingWatched={markingMediaFileId === item.mediaFileId}
							onMarkWatched={(watchItem) => {
								detach(markAsWatched(watchItem));
							}}
						/>
					</div>
				))}
			</div>
		</section>
	);
}
