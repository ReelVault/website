import { cn } from "cn";
import { Fragment, useRef, useState } from "react";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useDisplayRefreshRate } from "../hooks/use-display-refresh-rate";
import { usePreviewMode, useSeekStep, useTimeLabels } from "../hooks/use-player-local-preferences";
import { type TrickplayFrame, usePlayerTrickplay, useTrickplayPrefetch } from "../hooks/use-player-trickplay";
import { usePlayerActions, usePlayerInfo, usePlayerMarkers, usePlayerProgressRanges, usePlayerTime } from "../player-context";
import { activeChapterIndex } from "../utils/player-chapters";
import { formatFps, mayJudder } from "../utils/player-fps";
import type { SeekStep } from "../utils/player-preferences.storage";
import { previewFrameKey, shouldUpdatePreview } from "../utils/player-preview";
import { resolveSeekTarget } from "../utils/player-seek-step";
import { type TimeLabelSegment, timeLabelSegments } from "../utils/player-time-labels";
import { formatTime } from "../utils/player-utils";

const SEGMENT_COLORS: Record<string, { bg: string; title: string }> = {
	intro: {
		bg: "bg-[#00c5ff]",
		title: m.plugins_markers_intro_word(),
	},
	credits: {
		bg: "bg-[#818cf8]",
		title: m.plugins_markers_credits_word(),
	},
	recap: {
		bg: "bg-[#a855f7]",
		title: m.plugins_markers_recap_word(),
	},
	chapter: {
		bg: "bg-[#f1f5f9]",
		title: m.plugins_markers_chapter(),
	},
	highlight: {
		bg: "bg-[#f43f5e]",
		title: m.plugins_markers_highlight_word(),
	},
};

function accessibleLabel(segment: TimeLabelSegment): string {
	if (segment.slot === "elapsed") return m.player_time_label_elapsed({ time: segment.text });
	if (segment.slot === "remaining") return m.player_time_label_remaining({ time: segment.text });
	if (segment.slot === "total") return m.player_time_label_total({ time: segment.text });

	return m.player_time_label_end({ time: segment.text });
}

function sliderKeyTarget(key: string, current: number, duration: number, seekStep: SeekStep) {
	if (key === "ArrowLeft") return resolveSeekTarget(current, seekStep, -1);
	if (key === "ArrowRight") return resolveSeekTarget(current, seekStep, 1, duration);
	if (key === "Home") return 0;
	if (key === "End") return duration;

	return null;
}

export function PlayerProgressBar() {
	const seekStep = useSeekStep();
	const refreshRate = useDisplayRefreshRate();
	const info = usePlayerInfo();
	const { duration, mediaFileId, fps } = info;
	// The server omits `chapters` when a file has none (the SDK type predates it).
	const chapters = info.chapters ?? [];
	const { currentTime, finishTime } = usePlayerTime();
	const { seek, videoRef } = usePlayerActions();
	const { markers } = usePlayerMarkers();
	const previewMode = usePreviewMode();
	const timeLabels = useTimeLabels();
	// Trickplay artifacts + VTT are only fetched after the first pointer
	// interaction with the bar — they are useless until the user hovers/scrubs.
	const [wantsTrickplay, setWantsTrickplay] = useState(false);
	const { getThumbnailAt, getPrefetchFrames, markSpriteUnavailable } = usePlayerTrickplay(mediaFileId, { enabled: wantsTrickplay });
	const { prefetch, cancel } = useTrickplayPrefetch(getPrefetchFrames, previewMode === "prefetch");
	const [lockedFrame, setLockedFrame] = useState<TrickplayFrame | null>(null);
	const lastPrefetchKeyRef = useRef<string | null>(null);
	const wasPlayingRef = useRef(false);

	// Two layers: transcoded (server, darker — can span hours) under buffered
	// (what hls.js appended to video.buffered, brighter — right at the playhead)
	const { bufferedRanges, transcodedRanges, transcodeProgressPercent } = usePlayerProgressRanges();
	const preparedPercent = transcodeProgressPercent !== null && transcodeProgressPercent < 99 ? Math.round(transcodeProgressPercent) : null;

	const [isScrubbing, setIsScrubbing] = useState(false);
	const [scrubTime, setScrubTime] = useState(currentTime);
	const [isHovering, setIsHovering] = useState(false);
	const [hoverTime, setHoverTime] = useState<number | null>(null);
	const [hoverPercent, setHoverPercent] = useState<number | null>(null);

	const displayedTime = isScrubbing ? scrubTime : currentTime;
	const activeChapter = chapters[activeChapterIndex(chapters, displayedTime)];
	const activeChapterTitle = activeChapter?.title ?? (activeChapter ? m.player_chapter({ index: activeChapter.index + 1 }) : "");
	const safeDuration = Math.max(duration, 0.001); // avoid div-by-zero
	const playedPercent = Math.min(100, Math.max(0, (displayedTime / safeDuration) * 100));

	const activeTooltipTime = isScrubbing ? scrubTime : hoverTime;
	const activeTooltipPercent = isScrubbing ? playedPercent : hoverPercent;
	const hoveredMarker =
		activeTooltipTime !== null
			? markers.find((segment) => activeTooltipTime >= segment.startSeconds && activeTooltipTime <= segment.endSeconds)
			: undefined;

	const hoveredFrame = activeTooltipTime !== null ? getThumbnailAt(activeTooltipTime) : { found: false };
	// Single-frame mode keeps the first sprite of a hover; the other modes follow the cue under the pointer.
	const trickplayFrame = previewMode === "single" && lockedFrame?.found ? lockedFrame : hoveredFrame;

	const resumeAfterScrub = () => {
		if (previewMode !== "pause" || !wasPlayingRef.current) return;

		wasPlayingRef.current = false;
		const video = videoRef.current;
		if (video) detach(() => video.play());
	};

	const commitSeek = () => {
		setIsScrubbing(false);
		detach(() => seek(scrubTime));
		resumeAfterScrub();
	};

	const timeFromEvent = (clientX: number, currentTarget: HTMLElement): { time: number; percent: number } | null => {
		const rect = currentTarget.getBoundingClientRect();
		if (rect.width <= 0) return null;

		const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));

		return { time: ratio * safeDuration, percent: ratio * 100 };
	};

	const updateHoverFromEvent = (clientX: number, currentTarget: HTMLElement) => {
		const position = timeFromEvent(clientX, currentTarget);
		if (!position) return;

		setHoverTime(position.time);
		setHoverPercent(position.percent);

		if (previewMode === "prefetch") {
			const key = previewFrameKey(getThumbnailAt(position.time));
			if (key !== null && key !== lastPrefetchKeyRef.current) {
				lastPrefetchKeyRef.current = key;
				prefetch(position.time);
			}
		}
	};

	const lockFrame = (time: number) => {
		if (previewMode !== "single") return;

		setLockedFrame((previous) => {
			const next = getThumbnailAt(time);
			const shouldUpdate = shouldUpdatePreview("single", previewFrameKey(previous ?? { found: false }), previewFrameKey(next));

			return shouldUpdate ? next : previous;
		});
	};

	const handlePointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
		setWantsTrickplay(true);
		setIsHovering(true);
		updateHoverFromEvent(event.clientX, event.currentTarget);
		lockFrame(timeFromEvent(event.clientX, event.currentTarget)?.time ?? 0);
	};

	const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
		updateHoverFromEvent(event.clientX, event.currentTarget);
	};

	const handlePointerLeave = () => {
		setIsHovering(false);
		setHoverTime(null);
		setHoverPercent(null);
		setLockedFrame(null);
		lastPrefetchKeyRef.current = null;
		cancel();
	};

	const labelSegments = timeLabelSegments(timeLabels, displayedTime, duration, finishTime);
	const leftLabels = labelSegments.filter((segment) => segment.slot !== "end");
	const endLabel = labelSegments.find((segment) => segment.slot === "end");

	return (
		<>
			<div className="flex w-full items-center justify-between">
				<div className="text-foreground/80 flex items-center gap-2 font-mono text-sm">
					{leftLabels.map((segment, index) => (
						<Fragment key={segment.slot}>
							{index > 0 && (
								<span className="text-muted-foreground" aria-hidden="true">
									{m.common_breadcrumb_separator()}
								</span>
							)}
							<span className="whitespace-nowrap">
								<span className="sr-only">{accessibleLabel(segment)}</span>
								<span aria-hidden="true">{segment.text}</span>
							</span>
						</Fragment>
					))}
					{activeChapter && (
						<span className="text-muted-foreground ml-2 max-w-48 truncate font-sans text-xs">
							{m.player_chapter_current({ title: activeChapterTitle })}
						</span>
					)}
				</div>
				<div className="flex items-center gap-2">
					{fps !== undefined && (
						<div className="bg-muted flex items-center gap-2 rounded-full px-3 py-1" title={m.player_fps_hint()}>
							<span className="text-primary font-mono text-sm font-bold">{m.player_fps_label({ fps: formatFps(fps) })}</span>
							{mayJudder(fps, refreshRate) && (
								<span className="text-warning text-[10px] font-bold tracking-wider uppercase">{m.player_judder_hint()}</span>
							)}
						</div>
					)}
					{endLabel && (
						<div className="bg-muted flex items-center gap-2 rounded-full px-3 py-1">
							<span className="text-muted-foreground text-[10px] font-bold tracking-widest uppercase">{m.player_finishing_at()}</span>
							<span className="text-primary font-mono text-sm font-bold">
								<span className="sr-only">{accessibleLabel(endLabel)}</span>
								<span aria-hidden="true">{endLabel.text}</span>
							</span>
						</div>
					)}
				</div>
			</div>

			<div
				data-player-progress-track
				className="group/track relative flex h-10 w-full cursor-pointer items-center"
				onPointerEnter={handlePointerEnter}
				onPointerMove={handlePointerMove}
				onPointerLeave={handlePointerLeave}
			>
				{(isHovering || isScrubbing) && activeTooltipTime !== null && activeTooltipPercent !== null && (
					<div
						className="pointer-events-none absolute bottom-8 z-40 flex -translate-x-1/2 flex-col items-center gap-1 transition-[border-color,background-color,color,box-shadow] duration-75 select-none"
						style={{
							left: `clamp(${trickplayFrame.found ? "88px" : "36px"}, ${activeTooltipPercent}%, calc(100% - ${trickplayFrame.found ? "88px" : "36px"}))`,
						}}
					>
						{trickplayFrame.found && trickplayFrame.url ? (
							<div
								data-player-preview-frame
								className="flex flex-col items-center gap-1.5 overflow-hidden rounded-xl border border-white/20 bg-black/95 p-1.5 shadow-2xl"
							>
								{/* Opacity, not display: the browser must still request the sprite so a deleted one can be caught. */}
								<img
									src={trickplayFrame.url}
									alt=""
									aria-hidden
									className="pointer-events-none absolute size-px opacity-0"
									onError={() => markSpriteUnavailable(trickplayFrame.url ?? "")}
								/>
								<div
									className="relative overflow-hidden rounded-lg bg-black"
									style={{
										width: trickplayFrame.width ?? 160,
										height: trickplayFrame.height ?? 90,
										backgroundImage: `url(${trickplayFrame.url})`,
										backgroundPosition: `-${trickplayFrame.x ?? 0}px -${trickplayFrame.y ?? 0}px`,
										backgroundRepeat: "no-repeat",
									}}
								/>
								<div className="flex flex-col items-center px-1 pb-0.5">
									{hoveredMarker?.label && (
										<span className="max-w-36 truncate text-[10px] leading-tight font-medium text-white/70">{hoveredMarker.label}</span>
									)}
									<span className="font-mono text-xs leading-tight font-bold tracking-tight text-white">
										{formatTime(activeTooltipTime, duration)}
									</span>
									{preparedPercent !== null && (
										<span className="text-[10px] leading-tight text-white/60">
											{m.player_transcode_prepared({ percent: preparedPercent })}
										</span>
									)}
								</div>
							</div>
						) : (
							<div className="flex flex-col items-center gap-0.5 rounded-md bg-black/90 px-2.5 py-1 text-white shadow-xl ring-1 ring-white/10">
								{hoveredMarker?.label && (
									<span className="max-w-50 truncate text-[10px] leading-tight font-medium text-white/70">{hoveredMarker.label}</span>
								)}
								<span className="font-mono text-xs leading-tight font-semibold tracking-tight">
									{formatTime(activeTooltipTime, duration)}
								</span>
								{preparedPercent !== null && (
									<span className="text-[10px] leading-tight text-white/60">
										{m.player_transcode_prepared({ percent: preparedPercent })}
									</span>
								)}
							</div>
						)}
					</div>
				)}

				<div aria-hidden className="absolute h-1.5 w-full rounded-full bg-white/20 transition-[height] duration-150 group-hover/track:h-2">
					{/* Transcoded so far (server) — darker underlay reaching hours ahead */}
					{transcodedRanges.map((range) => {
						const start = Math.min(100, Math.max(0, (range.startTime / safeDuration) * 100));
						const end = Math.min(100, Math.max(start, (range.endTime / safeDuration) * 100));

						return (
							<span
								key={`transcoded-${range.startTime}-${range.endTime}`}
								className="absolute inset-y-0 rounded-full bg-white/30"
								style={{ left: `${start}%`, width: `${end - start}%` }}
							/>
						);
					})}

					{/* Actually buffered by the player (video.buffered) — brighter sliver at the playhead */}
					{bufferedRanges.map((range) => {
						const start = Math.min(100, Math.max(0, (range.startTime / safeDuration) * 100));
						const end = Math.min(100, Math.max(start, (range.endTime / safeDuration) * 100));

						return (
							<span
								key={`buffered-${range.startTime}-${range.endTime}`}
								className="absolute inset-y-0 rounded-full bg-white/55"
								style={{ left: `${start}%`, width: `${end - start}%` }}
							/>
						);
					})}

					<span className="bg-primary absolute inset-y-0 left-0 rounded-full shadow-xs" style={{ width: `${playedPercent}%` }} />

					{chapters.map((chapter) => {
						const start = Math.min(100, Math.max(0, (chapter.startSeconds / safeDuration) * 100));
						const title = chapter.title ?? m.player_chapter({ index: chapter.index + 1 });

						return (
							<span
								key={chapter.id}
								data-player-chapter-tick
								title={m.player_chapter_marker({ title, time: formatTime(chapter.startSeconds) })}
								className="bg-foreground/80 absolute -top-1 z-25 h-2 w-0.5 -translate-x-1/2 rounded-full"
								style={{ left: `${start}%` }}
							/>
						);
					})}

					{markers.map((segment) => {
						const isPoint = segment.type === "highlight" || segment.startSeconds === segment.endSeconds;
						const start = Math.min(100, Math.max(0, (segment.startSeconds / safeDuration) * 100));
						const end = Math.min(100, Math.max(start, (segment.endSeconds / safeDuration) * 100));
						const colorConfig = SEGMENT_COLORS[segment.type] ?? {
							bg: "bg-warning",
							title: segment.type,
						};

						if (isPoint) {
							return (
								<span
									key={segment.id}
									title={`📌 ${segment.label ?? colorConfig.title} (${formatTime(segment.startSeconds)})`}
									className="group/pin pointer-events-none absolute -top-1 z-25 flex -translate-x-1/2 flex-col items-center"
									style={{ left: `${start}%` }}
								>
									<span className={cn("border-background size-3 rounded-full border-2 shadow-md", colorConfig.bg)} />
								</span>
							);
						}

						const width = Math.max(0.4, end - start);

						return (
							<span
								key={segment.id}
								title={`${segment.label ?? colorConfig.title} (${formatTime(segment.startSeconds)} - ${formatTime(segment.endSeconds)})`}
								className={cn("absolute inset-y-0 z-20 transition-opacity", colorConfig.bg)}
								style={{ left: `${start}%`, width: `${width}%` }}
							/>
						);
					})}
				</div>

				<input
					type="range"
					min={0}
					max={safeDuration}
					step={0.1}
					value={displayedTime}
					aria-label={m.player_playback_position_aria()}
					aria-valuemin={0}
					aria-valuemax={safeDuration}
					aria-valuenow={displayedTime}
					aria-valuetext={m.player_progress_position({ position: formatTime(displayedTime), duration: formatTime(safeDuration) })}
					className="focus-visible:ring-primary [&::-moz-range-thumb]:bg-primary [&::-webkit-slider-thumb]:bg-primary absolute z-30 h-10 w-full cursor-pointer appearance-none bg-transparent focus-visible:ring-2 focus-visible:outline-none [&::-moz-range-progress]:bg-transparent [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:bg-transparent [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-md"
					onPointerDown={(event) => {
						try {
							event.currentTarget.setPointerCapture(event.pointerId);
						} catch {
							// ignore
						}

						setWantsTrickplay(true);
						setScrubTime(currentTime);
						setIsScrubbing(true);
						lockFrame(currentTime);

						if (previewMode === "pause") {
							const video = videoRef.current;
							wasPlayingRef.current = Boolean(video && !video.paused);
							if (wasPlayingRef.current) video?.pause();
						}
					}}
					onChange={(event) => setScrubTime(Number(event.target.value))}
					onPointerUp={(event) => {
						try {
							event.currentTarget.releasePointerCapture(event.pointerId);
						} catch {
							// ignore
						}

						commitSeek();
					}}
					onPointerCancel={() => {
						setIsScrubbing(false);
						resumeAfterScrub();
					}}
					onKeyDown={(event) => {
						// The global shortcuts skip focused inputs, so the slider owns its keys: arrows
						// use the stored seek step instead of the 0.1 s range step.
						const target = sliderKeyTarget(event.key, currentTime, safeDuration, seekStep);
						if (target === null) return;

						event.preventDefault();
						detach(() => seek(target));
					}}
				/>
			</div>
		</>
	);
}
