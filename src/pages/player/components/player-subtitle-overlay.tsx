import { cn } from "cn";
import { useState } from "react";
import { useSubtitleFont, useSubtitleOutline, useSubtitleScale } from "../hooks/use-player-local-preferences";
import { usePlayerSubtitles, usePlayerTime } from "../player-context";
import { SUBTITLE_FONT_CLASSES, SUBTITLE_OUTLINE_CLASSES, subtitleFontSize, subtitleOverlayStyle } from "../utils/player-subtitle-style";
import { parseSubtitleMarkup } from "../utils/subtitle-markup.utils";
import { parseSubtitles, type SubtitleCue } from "./player-subtitle-parser";

const COLOR_CLASSES = {
	white: "text-white",
	yellow: "text-yellow-300",
	cyan: "text-cyan-300",
	green: "text-green-300",
};

const BG_CLASSES = {
	none: "bg-transparent shadow-none",
	semi: "bg-black/60 shadow-lg",
	solid: "bg-black shadow-lg",
};

export interface CueStyling {
	sizeStyle: string;
	colorClass: string;
	bgClass: string;
	/** Selected UI font token; script fallbacks still take precedence per cue. */
	fontClass: string;
	outlineClass: string;
}

function cuesActiveAt(cues: readonly SubtitleCue[], time: number): SubtitleCue[] {
	return cues.filter((cue) => time >= cue.startTime && time <= cue.endTime);
}

/**
 * Returns the active cues keeping a stable reference as long as the set
 * of actually visible cues does not change. That lets `usePlayerTime` tick
 * several times a second while the cue components (memoized by the React Compiler)
 * are not re-rendered when nothing changed on screen anyway.
 */
function useActiveCues(cues: readonly SubtitleCue[], effectiveTime: number): SubtitleCue[] {
	const [activeCues, setActiveCues] = useState<SubtitleCue[]>(() => cuesActiveAt(cues, effectiveTime));
	const next = cuesActiveAt(cues, effectiveTime);
	const unchanged = next.length === activeCues.length && next.every((cue, index) => cue === activeCues[index]);

	// Adjusting state during render (not in an effect) keeps the cues on the same frame as the playhead.
	if (!unchanged) setActiveCues(next);

	return unchanged ? activeCues : next;
}

interface CueBuckets {
	top: SubtitleCue[];
	middle: SubtitleCue[];
	bottom: SubtitleCue[];
}

function splitCuesByPosition(cues: readonly SubtitleCue[], subtitlePosition: "top" | "middle" | "bottom"): CueBuckets {
	const buckets: CueBuckets = { top: [], middle: [], bottom: [] };

	for (const cue of cues) {
		if (subtitlePosition === "top") buckets.top.push(cue);
		else if (subtitlePosition === "middle") buckets.middle.push(cue);
		else if (cue.vAlign === "top") buckets.top.push(cue);
		else if (cue.vAlign === "middle") buckets.middle.push(cue);
		else buckets.bottom.push(cue);
	}

	return buckets;
}

export const SubtitleCueItem = function SubtitleCueItem({ cue, styling }: { cue: SubtitleCue; styling: CueStyling }) {
	let alignClass = "text-center";
	if (cue.hAlign === "left") alignClass = "text-left self-start";
	else if (cue.hAlign === "right") alignClass = "text-right self-end";

	const segments = parseSubtitleMarkup(cue.html);

	return (
		<div
			dir={cue.dir}
			className={cn(
				"w-fit rounded-md px-24 py-1.5 font-medium tracking-wide",
				cue.fontClass ?? styling.fontClass,
				styling.outlineClass,
				styling.colorClass,
				styling.bgClass,
				alignClass,
			)}
			style={{ fontSize: styling.sizeStyle }}
		>
			{segments.map((segment) =>
				segment.kind === "break" ? (
					<br key={segment.id} />
				) : (
					<span
						key={segment.id}
						className={cn(
							segment.italic && "italic",
							segment.bold && "font-bold",
							segment.underline && "underline",
							segment.strike && "line-through",
							segment.dim && "opacity-75",
						)}
						style={segment.color ? { color: segment.color } : undefined}
					>
						{segment.text}
					</span>
				),
			)}
		</div>
	);
};

export function PlayerSubtitleOverlay({ controlsVisible }: { controlsVisible: boolean }) {
	const { selectedSubtitle, subtitleContent, subtitleSize, subtitlePosition, subtitleColor, subtitleBackground, subtitleOffset } =
		usePlayerSubtitles();
	const { currentTime } = usePlayerTime();
	const subtitleFont = useSubtitleFont();
	const subtitleOutline = useSubtitleOutline();
	const subtitleScale = useSubtitleScale();

	// Parsing the whole file on every currentTime tick (~4-5x/s) delays cue rendering —
	// cues depend only on the subtitle content, so parse once per selection.
	const cues = !(selectedSubtitle && subtitleContent) ? [] : parseSubtitles(subtitleContent);

	const effectiveTime = currentTime - subtitleOffset;
	const activeCues = useActiveCues(cues, effectiveTime);

	const buckets = splitCuesByPosition(activeCues, subtitlePosition);

	const styling: CueStyling = {
		sizeStyle: subtitleFontSize(subtitleSize),
		colorClass: COLOR_CLASSES[subtitleColor],
		bgClass: BG_CLASSES[subtitleBackground],
		fontClass: SUBTITLE_FONT_CLASSES[subtitleFont],
		outlineClass: SUBTITLE_OUTLINE_CLASSES[subtitleOutline],
	};

	if (activeCues.length === 0) return null;

	return (
		<div
			className="pointer-events-none absolute inset-0 z-15 select-none"
			style={subtitleOverlayStyle(subtitleScale)}
			aria-live="polite"
			aria-atomic="true"
		>
			{buckets.top.length > 0 && (
				<div className="absolute inset-x-0 top-16 flex flex-col items-center gap-1.5 px-8 transition-opacity duration-200">
					{buckets.top.map((cue) => (
						<SubtitleCueItem key={cue.id} cue={cue} styling={styling} />
					))}
				</div>
			)}

			{buckets.middle.length > 0 && (
				<div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 flex-col items-center gap-1.5 px-8">
					{buckets.middle.map((cue) => (
						<SubtitleCueItem key={cue.id} cue={cue} styling={styling} />
					))}
				</div>
			)}

			{buckets.bottom.length > 0 && (
				<div
					className={cn("absolute inset-x-0 flex flex-col items-center gap-1.5 px-8 transition-[bottom] duration-200", {
						"bottom-28": controlsVisible,
						"bottom-16": !controlsVisible,
					})}
				>
					{buckets.bottom.map((cue) => (
						<SubtitleCueItem key={cue.id} cue={cue} styling={styling} />
					))}
				</div>
			)}
		</div>
	);
}
