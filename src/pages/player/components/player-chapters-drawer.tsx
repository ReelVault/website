import type { MediaFileChapter } from "@reelvault/sdk/client";
import { ListVideo } from "lucide-react";
import type { RefObject } from "react";
import { useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { getScrollBehavior } from "@/utils/scroll-behavior";

import { useChapterThumbnailInterval } from "../hooks/use-player-local-preferences";
import { usePlayerTrickplay } from "../hooks/use-player-trickplay";
import { usePlayerActions, usePlayerInfo, usePlayerTime } from "../player-context";
import { activeChapterIndex, chapterThumbnailTimes } from "../utils/player-chapters";
import { formatTime } from "../utils/player-utils";
import { PlayerControlButton } from "./player-control-button";

export function PlayerChaptersDrawer({
	open: openProp,
	onOpenChange: onOpenChangeProp,
	finalFocusRef,
}: {
	/** Controlled mode (footer shell): the trigger lives in the chrome and this renders only the drawer. Omit both for the standalone trigger+drawer. */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	finalFocusRef?: RefObject<HTMLElement | null>;
} = {}) {
	const chapters = usePlayerInfo().chapters ?? [];
	const [internalOpen, setInternalOpen] = useState(false);
	const isControlled = openProp !== undefined;
	const open = openProp ?? internalOpen;
	const setOpen = onOpenChangeProp ?? setInternalOpen;

	if (chapters.length === 0) return null;

	return (
		<Drawer open={open} onOpenChange={setOpen}>
			{!isControlled && (
				<PlayerControlButton
					description={m.player_chapters()}
					ariaLabel={m.player_chapters()}
					render={<DrawerTrigger aria-label={m.player_chapters()} />}
				>
					<ListVideo className="size-5" aria-hidden="true" />
				</PlayerControlButton>
			)}
			<DrawerContent finalFocus={finalFocusRef} className="fixed inset-y-0 right-0 flex h-full w-full flex-col border-l sm:max-w-md">
				<DrawerHeader className="shrink-0 space-y-1 border-b text-left">
					<DrawerTitle>{m.player_chapters()}</DrawerTitle>
					<DrawerDescription>{m.player_chapters_count({ count: chapters.length })}</DrawerDescription>
				</DrawerHeader>
				<ChapterList chapters={chapters} onJump={() => setOpen(false)} />
			</DrawerContent>
		</Drawer>
	);
}

function ChapterList({ chapters, onJump }: { chapters: MediaFileChapter[]; onJump: () => void }) {
	const { currentTime } = usePlayerTime();
	const { mediaFileId, profileId } = usePlayerInfo();
	const { seek } = usePlayerActions();
	const interval = useChapterThumbnailInterval(profileId);
	// The sprite/VTT queries are shared with the scrub preview; they only start
	// when thumbnails are enabled and this list is actually mounted (drawer open).
	const { getThumbnailAt } = usePlayerTrickplay(mediaFileId, { enabled: interval > 0 });
	const thumbnails = chapterThumbnailTimes(chapters, interval);
	const activeIndex = activeChapterIndex(chapters, currentTime);
	const activeRowRef = useRef<HTMLButtonElement | null>(null);

	// The list mounts only after the drawer opens — scroll once to the active
	// chapter, like the episodes drawer, not on every playhead move.
	useEffect(() => {
		activeRowRef.current?.scrollIntoView({ block: "center", behavior: getScrollBehavior() });
	}, []);

	return (
		<div data-player-chapter-list className="custom-scrollbar flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-3">
			{chapters.map((chapter, index) => {
				const title = chapter.title ?? m.player_chapter({ index: chapter.index + 1 });
				const chapterSamples = thumbnails.find((sample) => sample.chapterId === chapter.id)?.times ?? [];

				const timeRange = m.player_chapter_time_range({
					start: formatTime(chapter.startSeconds),
					end: formatTime(chapter.endSeconds),
				});

				return (
					<button
						key={chapter.id}
						type="button"
						ref={
							index === activeIndex
								? (el) => {
										activeRowRef.current = el;
									}
								: undefined
						}
						aria-label={`${m.player_jump_to_chapter({ index: chapter.index + 1 })}: ${title}, ${timeRange}`}
						aria-current={index === activeIndex ? "true" : undefined}
						onClick={() => {
							onJump();
							detach(() => seek(chapter.startSeconds));
						}}
						className="hover:bg-accent flex min-h-14 items-center justify-between gap-3 rounded-lg px-3 text-left transition-colors"
					>
						<span className="flex min-w-0 flex-col gap-0.5">
							<span className="flex items-center gap-2 text-sm font-medium">
								<span className="text-muted-foreground w-5 shrink-0 text-xs tabular-nums">{chapter.index + 1}</span>
								<span className="truncate">{title}</span>
								{index === activeIndex && (
									<Badge weight="semibold" variant="primary" size="xs">
										{m.player_playing_word()}
									</Badge>
								)}
							</span>
							<span className="text-muted-foreground text-xs tabular-nums">{timeRange}</span>
							{chapterSamples.length > 0 && (
								<span data-player-chapter-thumbs className="flex items-center gap-1">
									{chapterSamples.map((time) => {
										const frame = getThumbnailAt(time);
										if (!(frame.found && frame.url)) return null;

										const width = frame.width ?? 160;
										const scale = 40 / width;

										return (
											<span
												key={`${chapter.id}-${time}`}
												data-player-chapter-thumb
												title={m.player_chapter_thumbnail_time({ time: formatTime(time) })}
												className="relative block size-10 shrink-0 overflow-hidden rounded-sm bg-black"
											>
												<span
													className="absolute top-0 left-0"
													style={{
														width,
														height: frame.height ?? 90,
														transform: `scale(${scale})`,
														transformOrigin: "top left",
														backgroundImage: `url(${frame.url})`,
														backgroundPosition: `-${frame.x ?? 0}px -${frame.y ?? 0}px`,
														backgroundRepeat: "no-repeat",
													}}
												/>
											</span>
										);
									})}
								</span>
							)}
						</span>
					</button>
				);
			})}
		</div>
	);
}
