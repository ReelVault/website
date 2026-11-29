import { ListVideo } from "lucide-react";
import { useState } from "react";
import type { MediaChapter } from "@/client/chapters-api";
import { Badge } from "@/components/ui/badge";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { usePlayerActions, usePlayerInfo, usePlayerTime } from "../player-context";
import { activeChapterIndex } from "../utils/player-chapters";
import { formatTime } from "../utils/player-utils";
import { PlayerControlButton } from "./player-control-button";

export function PlayerChaptersDrawer() {
	const chapters = usePlayerInfo().chapters ?? [];
	const [isOpen, setIsOpen] = useState(false);

	if (chapters.length === 0) return null;

	return (
		<Drawer open={isOpen} onOpenChange={setIsOpen}>
			<PlayerControlButton description={m.player_chapters()} render={<DrawerTrigger aria-label={m.player_chapters()} />}>
				<ListVideo className="size-5" aria-hidden="true" />
			</PlayerControlButton>
			<DrawerContent className="fixed inset-y-0 right-0 flex h-full w-full flex-col border-l sm:max-w-md">
				<DrawerHeader className="shrink-0 space-y-1 border-b text-left">
					<DrawerTitle>{m.player_chapters()}</DrawerTitle>
					<DrawerDescription>{m.player_chapters_count({ count: chapters.length })}</DrawerDescription>
				</DrawerHeader>
				<ChapterList chapters={chapters} onJump={() => setIsOpen(false)} />
			</DrawerContent>
		</Drawer>
	);
}

function ChapterList({ chapters, onJump }: { chapters: MediaChapter[]; onJump: () => void }) {
	const { currentTime } = usePlayerTime();
	const { seek } = usePlayerActions();
	const activeIndex = activeChapterIndex(chapters, currentTime);

	return (
		<div data-player-chapter-list className="custom-scrollbar flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-3">
			{chapters.map((chapter, index) => {
				const title = chapter.title ?? m.player_chapter({ index: chapter.index + 1 });

				return (
					<button
						key={chapter.id}
						type="button"
						aria-label={m.player_jump_to_chapter({ index: chapter.index + 1 })}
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
							<span className="text-muted-foreground text-xs tabular-nums">
								{m.player_chapter_time_range({ start: formatTime(chapter.startSeconds), end: formatTime(chapter.endSeconds) })}
							</span>
						</span>
					</button>
				);
			})}
		</div>
	);
}
