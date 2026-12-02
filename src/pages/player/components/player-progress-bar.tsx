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
import { type PreviewMode, previewFrameKey, shouldUpdatePreview } from "../utils/player-preview";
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

interface RangeLike {
	startTime: number;
	endTime: number;
}
interface ChapterLike {
	id: string;
	index: number;
	startSeconds: number;
	title: string | null;
}
interface MarkerLike {
	id: string;
	type: string;
	startSeconds: number;
	endSeconds: number;
	label: string | null;
}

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

function timeFromEvent(clientX: number, currentTarget: HTMLElement, safeDuration: number) {
	const rect = currentTarget.getBoundingClientRect();
	if (rect.width <= 0) return null;

	const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));

	return { time: ratio * safeDuration, percent: ratio * 100 };
}

function capturePointerSafely(event: React.PointerEvent<HTMLInputElement>) {
	try {
		event.currentTarget.setPointerCapture(event.pointerId);
	} catch {
		// ignore
	}
}

function releasePointerSafely(event: React.PointerEvent<HTMLInputElement>) {
	try {
		event.currentTarget.releasePointerCapture(event.pointerId);
	} catch {
		// ignore
	}
}

/** Used while paused: remembers whether scrubbing interrupted playback and pauses the element. */
function captureScrubPlayIntent(previewMode: PreviewMode, video: HTMLVideoElement | null, wasPlaying: React.RefObject<boolean>) {
	if (previewMode !== "pause") return;

	wasPlaying.current = Boolean(video && !video.paused);
	if (wasPlaying.current) video?.pause();
}

function resolvePreparedPercent(percent: number | null): number | null {
	return percent !== null && percent < 99 ? Math.round(percent) : null;
}

function resolveChapterTitle(chapter: ChapterLike | undefined): string {
	return chapter?.title ?? (chapter ? m.player_chapter({ index: chapter.index + 1 }) : "");
}

function resolveDisplayedTime(isScrubbing: boolean, scrubTime: number, currentTime: number): number {
	return isScrubbing ? scrubTime : currentTime;
}

function resolveTooltipTime(isScrubbing: boolean, scrubTime: number, hoverTime: number | null): number | null {
	return isScrubbing ? scrubTime : hoverTime;
}

function resolveTooltipPercent(isScrubbing: boolean, playedPercent: number, hoverPercent: number | null): number | null {
	return isScrubbing ? playedPercent : hoverPercent;
}

function resolveHoveredMarker(time: number | null, markers: MarkerLike[]): MarkerLike | undefined {
	return time !== null ? markers.find((segment) => time >= segment.startSeconds && time <= segment.endSeconds) : undefined;
}

function resolveHoveredFrame(time: number | null, getThumbnailAt: (time: number) => TrickplayFrame): TrickplayFrame {
	return time !== null ? getThumbnailAt(time) : { found: false };
}

function resolveTrickplayFrame(previewMode: PreviewMode, lockedFrame: TrickplayFrame | null, hoveredFrame: TrickplayFrame): TrickplayFrame {
	return previewMode === "single" && lockedFrame?.found ? lockedFrame : hoveredFrame;
}

function prefetchKeyForHover(previewMode: PreviewMode, frame: TrickplayFrame, lastKey: string | null): string | null {
	if (previewMode !== "prefetch") return null;

	const key = previewFrameKey(frame);

	return key !== null && key !== lastKey ? key : null;
}

function shouldUpdateLockedFrame(previewMode: PreviewMode, previous: TrickplayFrame | null, next: TrickplayFrame): boolean {
	if (previewMode !== "single") return false;

	return shouldUpdatePreview("single", previewFrameKey(previous ?? { found: false }), previewFrameKey(next));
}

function segmentPercent(value: number, safeDuration: number): number {
	return Math.min(100, Math.max(0, (value / safeDuration) * 100));
}

function rangePercents(range: RangeLike, safeDuration: number): { start: number; end: number } {
	const start = segmentPercent(range.startTime, safeDuration);

	return { start, end: Math.min(100, Math.max(start, segmentPercent(range.endTime, safeDuration))) };
}

function markerPercents(segment: MarkerLike, safeDuration: number): { start: number; end: number; isPoint: boolean } {
	const isPoint = segment.type === "highlight" || segment.startSeconds === segment.endSeconds;

	return { start: segmentPercent(segment.startSeconds, safeDuration), end: segmentPercent(segment.endSeconds, safeDuration), isPoint };
}

function markerColor(segment: MarkerLike): { bg: string; title: string } {
	return SEGMENT_COLORS[segment.type] ?? { bg: "bg-warning", title: segment.type };
}

function TimeLabelsHeader({
	leftLabels,
	endLabel,
	fps,
	refreshRate,
	activeChapterTitle,
	hasActiveChapter,
}: {
	leftLabels: TimeLabelSegment[];
	endLabel: TimeLabelSegment | undefined;
	fps: number | undefined;
	refreshRate: number | undefined;
	activeChapterTitle: string;
	hasActiveChapter: boolean;
}) {
	return (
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
				{hasActiveChapter && (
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
	);
}

function TooltipCaption({
	time,
	duration,
	markerLabel,
	preparedPercent,
}: {
	time: number;
	duration: number;
	markerLabel: string | null | undefined;
	preparedPercent: number | null;
}) {
	return (
		<>
			{markerLabel && <span className="max-w-36 truncate text-[10px] leading-tight font-medium text-white/70">{markerLabel}</span>}
			<span className="font-mono text-xs leading-tight font-bold tracking-tight text-white">{formatTime(time, duration)}</span>
			{preparedPercent !== null && (
				<span className="text-[10px] leading-tight text-white/60">{m.player_transcode_prepared({ percent: preparedPercent })}</span>
			)}
		</>
	);
}

function TrickplayTooltip({
	frame,
	time,
	duration,
	markerLabel,
	preparedPercent,
	onSpriteError,
}: {
	frame: TrickplayFrame;
	time: number;
	duration: number;
	markerLabel: string | null | undefined;
	preparedPercent: number | null;
	onSpriteError: () => void;
}) {
	return (
		<div
			data-player-preview-frame
			className="flex flex-col items-center gap-1.5 overflow-hidden rounded-xl border border-white/20 bg-black/95 p-1.5 shadow-2xl"
		>
			{/* Opacity, not display: the browser must still request the sprite so a deleted one can be caught. */}
			<img src={frame.url} alt="" aria-hidden className="pointer-events-none absolute size-px opacity-0" onError={onSpriteError} />
			<div
				className="relative overflow-hidden rounded-lg bg-black"
				style={{
					width: frame.width ?? 160,
					height: frame.height ?? 90,
					backgroundImage: frame.url ? `url(${frame.url})` : undefined,
					backgroundPosition: `-${frame.x ?? 0}px -${frame.y ?? 0}px`,
					backgroundRepeat: "no-repeat",
				}}
			/>
			<div className="flex flex-col items-center px-1 pb-0.5">
				<TooltipCaption time={time} duration={duration} markerLabel={markerLabel} preparedPercent={preparedPercent} />
			</div>
		</div>
	);
}

function PlainTooltip({
	time,
	duration,
	markerLabel,
	preparedPercent,
}: {
	time: number;
	duration: number;
	markerLabel: string | null | undefined;
	preparedPercent: number | null;
}) {
	return (
		<div className="flex flex-col items-center gap-0.5 rounded-md bg-black/90 px-2.5 py-1 text-white shadow-xl ring-1 ring-white/10">
			{markerLabel && <span className="max-w-50 truncate text-[10px] leading-tight font-medium text-white/70">{markerLabel}</span>}
			<span className="font-mono text-xs leading-tight font-semibold tracking-tight">{formatTime(time, duration)}</span>
			{preparedPercent !== null && (
				<span className="text-[10px] leading-tight text-white/60">{m.player_transcode_prepared({ percent: preparedPercent })}</span>
			)}
		</div>
	);
}

function ScrubTooltip({
	time,
	percent,
	duration,
	frame,
	markerLabel,
	preparedPercent,
	onSpriteError,
}: {
	time: number;
	percent: number;
	duration: number;
	frame: TrickplayFrame;
	markerLabel: string | null | undefined;
	preparedPercent: number | null;
	onSpriteError: () => void;
}) {
	const edge = frame.found ? "88px" : "36px";

	return (
		<div
			className="pointer-events-none absolute bottom-8 z-40 flex -translate-x-1/2 flex-col items-center gap-1 transition-[border-color,background-color,color,box-shadow] duration-75 select-none"
			style={{ left: `clamp(${edge}, ${percent}%, calc(100% - ${edge}))` }}
		>
			{frame.found && frame.url ? (
				<TrickplayTooltip
					frame={frame}
					time={time}
					duration={duration}
					markerLabel={markerLabel}
					preparedPercent={preparedPercent}
					onSpriteError={onSpriteError}
				/>
			) : (
				<PlainTooltip time={time} duration={duration} markerLabel={markerLabel} preparedPercent={preparedPercent} />
			)}
		</div>
	);
}

function RangeLayer({
	ranges,
	safeDuration,
	keyPrefix,
	className,
}: {
	ranges: RangeLike[];
	safeDuration: number;
	keyPrefix: string;
	className: string;
}) {
	return (
		<>
			{ranges.map((range) => {
				const { start, end } = rangePercents(range, safeDuration);

				return (
					<span
						key={`${keyPrefix}-${range.startTime}-${range.endTime}`}
						className={cn("absolute inset-y-0 rounded-full", className)}
						style={{ left: `${start}%`, width: `${end - start}%` }}
					/>
				);
			})}
		</>
	);
}

function ChapterTicks({ chapters, safeDuration }: { chapters: ChapterLike[]; safeDuration: number }) {
	return (
		<>
			{chapters.map((chapter) => {
				const start = segmentPercent(chapter.startSeconds, safeDuration);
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
		</>
	);
}

function MarkerSegment({ segment, safeDuration }: { segment: MarkerLike; safeDuration: number }) {
	const { start, end, isPoint } = markerPercents(segment, safeDuration);
	const colorConfig = markerColor(segment);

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
}

function MarkerSegments({ markers, safeDuration }: { markers: MarkerLike[]; safeDuration: number }) {
	return (
		<>
			{markers.map((segment) => (
				<MarkerSegment key={segment.id} segment={segment} safeDuration={safeDuration} />
			))}
		</>
	);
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
	const preparedPercent = resolvePreparedPercent(transcodeProgressPercent);

	const [isScrubbing, setIsScrubbing] = useState(false);
	const [scrubTime, setScrubTime] = useState(currentTime);
	const [isHovering, setIsHovering] = useState(false);
	const [hoverTime, setHoverTime] = useState<number | null>(null);
	const [hoverPercent, setHoverPercent] = useState<number | null>(null);

	const displayedTime = resolveDisplayedTime(isScrubbing, scrubTime, currentTime);
	const activeChapter = chapters[activeChapterIndex(chapters, displayedTime)];
	const activeChapterTitle = resolveChapterTitle(activeChapter);
	const safeDuration = Math.max(duration, 0.001); // avoid div-by-zero
	const playedPercent = Math.min(100, Math.max(0, (displayedTime / safeDuration) * 100));

	const activeTooltipTime = resolveTooltipTime(isScrubbing, scrubTime, hoverTime);
	const activeTooltipPercent = resolveTooltipPercent(isScrubbing, playedPercent, hoverPercent);
	const hoveredMarker = resolveHoveredMarker(activeTooltipTime, markers);
	const hoveredFrame = resolveHoveredFrame(activeTooltipTime, getThumbnailAt);
	// Single-frame mode keeps the first sprite of a hover; the other modes follow the cue under the pointer.
	const trickplayFrame = resolveTrickplayFrame(previewMode, lockedFrame, hoveredFrame);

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

	const updateHoverFromEvent = (clientX: number, currentTarget: HTMLElement) => {
		const position = timeFromEvent(clientX, currentTarget, safeDuration);
		if (!position) return;

		setHoverTime(position.time);
		setHoverPercent(position.percent);

		const key = prefetchKeyForHover(previewMode, getThumbnailAt(position.time), lastPrefetchKeyRef.current);
		if (key !== null) {
			lastPrefetchKeyRef.current = key;
			prefetch(position.time);
		}
	};

	const lockFrame = (time: number) => {
		if (previewMode !== "single") return;

		setLockedFrame((previous) => {
			const next = getThumbnailAt(time);

			return shouldUpdateLockedFrame(previewMode, previous, next) ? next : previous;
		});
	};

	const handlePointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
		setWantsTrickplay(true);
		setIsHovering(true);
		updateHoverFromEvent(event.clientX, event.currentTarget);
		lockFrame(timeFromEvent(event.clientX, event.currentTarget, safeDuration)?.time ?? 0);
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
			<TimeLabelsHeader
				leftLabels={leftLabels}
				endLabel={endLabel}
				fps={fps}
				refreshRate={refreshRate}
				activeChapterTitle={activeChapterTitle}
				hasActiveChapter={Boolean(activeChapter)}
			/>

			<div
				data-player-progress-track
				className="group/track relative flex h-10 w-full cursor-pointer items-center"
				onPointerEnter={handlePointerEnter}
				onPointerMove={handlePointerMove}
				onPointerLeave={handlePointerLeave}
			>
				{(isHovering || isScrubbing) && activeTooltipTime !== null && activeTooltipPercent !== null && (
					<ScrubTooltip
						time={activeTooltipTime}
						percent={activeTooltipPercent}
						duration={duration}
						frame={trickplayFrame}
						markerLabel={hoveredMarker?.label}
						preparedPercent={preparedPercent}
						onSpriteError={() => markSpriteUnavailable(trickplayFrame.url ?? "")}
					/>
				)}

				<div aria-hidden className="absolute h-1.5 w-full rounded-full bg-white/20 transition-[height] duration-150 group-hover/track:h-2">
					{/* Transcoded so far (server) — darker underlay reaching hours ahead */}
					<RangeLayer ranges={transcodedRanges} safeDuration={safeDuration} keyPrefix="transcoded" className="bg-white/30" />

					{/* Actually buffered by the player (video.buffered) — brighter sliver at the playhead */}
					<RangeLayer ranges={bufferedRanges} safeDuration={safeDuration} keyPrefix="buffered" className="bg-white/55" />

					<span className="bg-primary absolute inset-y-0 left-0 rounded-full shadow-xs" style={{ width: `${playedPercent}%` }} />

					<ChapterTicks chapters={chapters} safeDuration={safeDuration} />

					<MarkerSegments markers={markers} safeDuration={safeDuration} />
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
						capturePointerSafely(event);

						setWantsTrickplay(true);
						setScrubTime(currentTime);
						setIsScrubbing(true);
						lockFrame(currentTime);

						captureScrubPlayIntent(previewMode, videoRef.current, wasPlayingRef);
					}}
					onChange={(event) => setScrubTime(Number(event.target.value))}
					onPointerUp={(event) => {
						releasePointerSafely(event);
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
