import type { ClientCapabilities } from "@reelvault/sdk";
import { cn } from "cn";
import { Check, Eye, EyeOff, Minus, Plus, RotateCcw, Search, SlidersHorizontal, Subtitles, Timer } from "lucide-react";
import type { RefObject } from "react";
import { useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { getLocaleTag } from "@/utils/format-utils";
import { useClientCapabilities } from "../hooks/use-client-capabilities";
import { useSubtitleFont, useSubtitleOutline, useSubtitleScale } from "../hooks/use-player-local-preferences";
import { usePlayerSettings, usePlayerSubtitles } from "../player-context";
import {
	isBitmapSubtitle,
	needsAssBurnInConfirmation,
	type PlayerMediaFile,
	type SubtitleBackground,
	type SubtitleColor,
	type SubtitleOption,
	type SubtitlePosition,
	type SubtitlePreferences,
	type SubtitleSize,
} from "../utils/player.types";
import {
	SUBTITLE_SCALE_MAX,
	SUBTITLE_SCALE_MIN,
	SUBTITLE_SCALE_STEP,
	type SubtitleFont,
	type SubtitleOutline,
	storeSubtitleFont,
	storeSubtitleOutline,
	storeSubtitleScale,
} from "../utils/player-preferences.storage";
import { SUBTITLE_FONT_CLASSES, SUBTITLE_OUTLINE_CLASSES, subtitleOverlayStyle } from "../utils/player-subtitle-style";
import { AssBurnInConfirmation } from "./player-ass-burn-in-confirmation";
import { AudioTrackBadges } from "./player-audio-track-badges";
import { PlayerControlButton } from "./player-control-button";
import { PlayerSubtitleSearchPanel } from "./player-subtitle-search-panel";
import { SubtitleTrackBadges } from "./player-subtitle-track-badges";

type AudioStream = PlayerMediaFile["audioStreams"][number];
type DialogTab = "media" | "styling" | "sync" | "search";

let languageDisplayNames: Intl.DisplayNames | undefined;
try {
	languageDisplayNames = new Intl.DisplayNames([getLocaleTag()], { type: "language" });
} catch {
	// Intl.DisplayNames unavailable — falls back to uppercased codes.
}

function formatSubtitleLanguage(code: string | null | undefined): string {
	if (!code || code === "und") return m.player_subtitles_word();

	try {
		return languageDisplayNames?.of(code.toLowerCase()) ?? code.toUpperCase();
	} catch {
		return code.toUpperCase();
	}
}

function formatSubtitleLabel(subtitle: {
	language: string;
	label?: string | null;
	type?: "embedded" | "external";
	format?: string;
	isDefault?: boolean;
}): string {
	const lang = formatSubtitleLanguage(subtitle.language);
	const base = subtitle.label ? `${subtitle.label} [${lang}]` : lang;
	const tags: string[] = [];
	if (subtitle.isDefault) tags.push(m.admin_subtitles_default());

	if (isBitmapSubtitle(subtitle.format)) tags.push(m.player_graphic_word());
	else if (subtitle.type === "embedded") tags.push(m.player_builtin_word());

	return tags.length > 0 ? `${base} (${tags.join(", ")})` : base;
}

const isSubtitleCompatible = (subtitle: { format?: string }) => !isBitmapSubtitle(subtitle.format);

/** Matches on the primary language subtag, so `en-US` and `en` count as the same language. */
function isPreferredLanguage(language: string | null | undefined, preferred: readonly string[]): boolean {
	if (!language) return false;

	const normalized = language.toLowerCase();
	const primary = normalized.split("-")[0] ?? "";

	return preferred.some((code) => code === normalized || code.split("-")[0] === primary);
}

function formatAudioLabel(stream: { language?: string | null; title?: string | null }): string {
	const lang = stream.language ? formatSubtitleLanguage(stream.language) : m.player_default_track();

	return stream.title ? `${lang} (${stream.title})` : lang;
}

function isAudioCompatible(capabilities: ClientCapabilities | undefined, stream: { codecName?: string | null }): boolean {
	return Boolean(capabilities?.audioCodecs.some((codec) => codec.toLowerCase() === stream.codecName?.toLowerCase()));
}

function parseDialogTab(value: string): DialogTab | undefined {
	if (value === "media" || value === "styling" || value === "sync" || value === "search") return value;

	return undefined;
}

function resolveOffsetStatus(subtitleOffset: number): string {
	if (subtitleOffset === 0) return m.player_subtitles_in_sync();
	if (subtitleOffset > 0) return m.player_subtitles_delayed();

	return m.player_subtitles_early();
}

const SUBTITLE_PREVIEW_SIZES: Record<SubtitleSize, string> = {
	small: "0.875rem",
	normal: "1rem",
	large: "1.125rem",
	"extra-large": "1.25rem",
};

const SUBTITLE_SIZES: Array<{ value: SubtitleSize; readonly label: string }> = [
	{
		value: "small",
		get label() {
			return m.admin_users_size_small();
		},
	},
	{
		value: "normal",
		get label() {
			return m.player_subtitles_size_normal();
		},
	},
	{
		value: "large",
		get label() {
			return m.admin_users_size_large();
		},
	},
	{
		value: "extra-large",
		get label() {
			return m.admin_users_size_very_large();
		},
	},
];

const SUBTITLE_POSITIONS: Array<{ value: SubtitlePosition; readonly label: string }> = [
	{
		value: "bottom",
		get label() {
			return m.admin_users_position_bottom();
		},
	},
	{
		value: "top",
		get label() {
			return m.admin_users_position_top();
		},
	},
	{
		value: "middle",
		get label() {
			return m.admin_users_position_middle();
		},
	},
];

const SUBTITLE_COLORS: Array<{ value: SubtitleColor; readonly label: string; colorClass: string }> = [
	{
		value: "white",
		get label() {
			return m.admin_users_color_white();
		},
		colorClass: "bg-white text-black",
	},
	{
		value: "yellow",
		get label() {
			return m.admin_users_color_yellow();
		},
		colorClass: "bg-amber-300 text-black",
	},
	{
		value: "cyan",
		get label() {
			return m.admin_users_color_light_blue();
		},
		colorClass: "bg-cyan-300 text-black",
	},
	{
		value: "green",
		get label() {
			return m.player_subtitles_color_green();
		},
		colorClass: "bg-emerald-300 text-black",
	},
];

const SUBTITLE_BACKGROUNDS: Array<{ value: SubtitleBackground; readonly label: string }> = [
	{
		value: "semi",
		get label() {
			return m.admin_users_bg_semi_transparent();
		},
	},
	{
		value: "none",
		get label() {
			return m.admin_users_no_background();
		},
	},
	{
		value: "solid",
		get label() {
			return m.admin_users_bg_opaque_black();
		},
	},
];

const SUBTITLE_FONT_OPTIONS: Array<{ value: SubtitleFont; readonly label: string }> = [
	{
		value: "sans",
		get label() {
			return m.player_subtitle_font_sans();
		},
	},
	{
		value: "heading",
		get label() {
			return m.player_subtitle_font_display();
		},
	},
	{
		value: "mono",
		get label() {
			return m.player_subtitle_font_monospace();
		},
	},
];

const SUBTITLE_OUTLINE_OPTIONS: Array<{ value: SubtitleOutline; readonly label: string }> = [
	{
		value: "on",
		get label() {
			return m.player_subtitle_outline_on();
		},
	},
	{
		value: "off",
		get label() {
			return m.player_subtitle_outline_off();
		},
	},
];

/**
 * Hides incompatible tracks while at least one compatible one exists.
 * When none are compatible, or the user enables the preview, all are shown.
 */
function splitByCompatibility<T>(items: T[], isCompatible: (item: T) => boolean): { visible: T[]; hiddenCount: number } {
	const compatible = items.filter((item) => isCompatible(item));
	const incompatibleCount = items.length - compatible.length;
	if (incompatibleCount === 0 || compatible.length === 0) return { visible: items, hiddenCount: 0 };

	return { visible: compatible, hiddenCount: incompatibleCount };
}

function Kbd({ children }: { children: string }) {
	return <kbd className="bg-muted text-foreground rounded px-1.5 py-0.5 font-mono text-[0.6875rem] font-semibold">{children}</kbd>;
}

function CompatibilityToggleButton({
	hiddenCount,
	isShown,
	onToggle,
	label,
}: {
	hiddenCount: number;
	isShown: boolean;
	onToggle: () => void;
	label: string;
}) {
	return (
		<Button
			tone="muted"
			type="button"
			variant="ghost"
			size="icon-sm"
			onClick={onToggle}
			title={isShown ? m.player_hide_incompatible({ label }) : m.player_show_incompatible({ hiddenCount })}
			aria-label={isShown ? m.player_hide_incompatible({ label }) : m.player_show_incompatible({ hiddenCount })}
			aria-pressed={isShown}
		>
			{isShown ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
		</Button>
	);
}

function OptionButtonGroup<T extends string>({
	options,
	value,
	onSelect,
}: {
	options: ReadonlyArray<{ value: T; label: string; colorClass?: string }>;
	value: T;
	onSelect: (value: T) => void;
}) {
	return (
		<div className="flex flex-col gap-1.5">
			{options.map((option) => (
				<Button
					key={option.value}
					type="button"
					aria-pressed={value === option.value}
					variant={value === option.value ? "default" : "outline"}
					size="sm"
					className="justify-start"
					onClick={() => onSelect(option.value)}
				>
					{option.colorClass && <span className={cn("mr-2 size-2.5 rounded-full border border-black/20", option.colorClass)} />}
					{option.label}
				</Button>
			))}
		</div>
	);
}

function DialogTabsList({ subtitleOffset }: { subtitleOffset: number }) {
	return (
		<TabsList className="mb-4 w-full max-w-full justify-start overflow-x-auto sm:w-fit sm:justify-center">
			<TabsTrigger value="media">{m.player_tracks_subtitles()}</TabsTrigger>
			<TabsTrigger value="sync">
				{m.player_sync_heading()}
				{subtitleOffset !== 0 && (
					<span className="bg-primary/20 py-0.2 text-primary ml-1.5 rounded px-1 font-mono text-[0.625rem]">
						{subtitleOffset > 0 ? `+${subtitleOffset.toFixed(1)}s` : `${subtitleOffset.toFixed(1)}s`}
					</span>
				)}
			</TabsTrigger>
			<TabsTrigger value="styling">{m.player_style_position_tab()}</TabsTrigger>
			<TabsTrigger value="search">{m.player_search_online()}</TabsTrigger>
		</TabsList>
	);
}

function AudioTrackRow({
	stream,
	selected,
	compatible,
	onSelect,
}: {
	stream: AudioStream;
	selected: boolean;
	compatible: boolean;
	onSelect: () => void;
}) {
	const hasCodecInfo = stream.codecName || (stream.channelLayout ?? stream.channels);

	return (
		<button
			type="button"
			aria-pressed={selected}
			onClick={onSelect}
			className={cn(
				"group hover:bg-muted/40 flex w-full items-center gap-3 px-3 py-3 text-left text-sm transition-colors",
				selected ? "text-foreground font-semibold" : "text-muted-foreground hover:text-foreground",
			)}
		>
			<div className="flex size-4 shrink-0 items-center justify-center">
				{selected ? <Check className="text-primary size-4" aria-hidden="true" /> : null}
			</div>
			<div className="flex min-w-0 flex-1 items-center justify-between gap-2">
				<div className="flex min-w-0 items-center gap-1.5">
					<span className="min-w-0 break-words">{formatAudioLabel(stream)}</span>
					{compatible ? (
						<Badge variant="success" size="xs" className="shrink-0">
							{m.player_best_compat()}
						</Badge>
					) : (
						<Badge variant="warning" size="xs" className="shrink-0">
							{m.player_needs_transcoding()}
						</Badge>
					)}
					<AudioTrackBadges stream={stream} />
				</div>
				{hasCodecInfo && (
					<span className="text-muted-foreground/70 shrink-0 font-mono text-xs">
						{stream.codecName.toUpperCase()} {stream.channelLayout ?? (stream.channels ? `${stream.channels}ch` : "")}
					</span>
				)}
			</div>
		</button>
	);
}

function AudioColumn({
	visibleStreams,
	selectedStream,
	capabilities,
	hiddenCount,
	showIncompatible,
	onToggleIncompatible,
	onSelect,
}: {
	visibleStreams: AudioStream[];
	selectedStream: AudioStream | undefined;
	capabilities: ClientCapabilities | undefined;
	hiddenCount: number;
	showIncompatible: boolean;
	onToggleIncompatible: () => void;
	onSelect: (stream: AudioStream) => void;
}) {
	return (
		<div className="flex flex-col">
			<div className="flex items-center justify-between gap-2">
				<div className="bg-muted/80 text-foreground flex-1 rounded-md px-4 py-2 text-center text-sm font-semibold tracking-wide shadow-xs">
					{m.player_audio_col()}
				</div>
				{hiddenCount > 0 && (
					<CompatibilityToggleButton
						hiddenCount={hiddenCount}
						isShown={showIncompatible}
						onToggle={onToggleIncompatible}
						label={m.player_audio_tracks_word()}
					/>
				)}
			</div>
			<div className="custom-scrollbar divide-border/15 mt-3 max-h-[48vh] divide-y overflow-y-auto pr-1">
				{visibleStreams.length === 0 ? (
					<div className="text-muted-foreground py-8 text-center text-sm">{m.player_no_alternative_audio()}</div>
				) : (
					visibleStreams.map((stream) => (
						<AudioTrackRow
							key={stream.index}
							stream={stream}
							selected={selectedStream?.index === stream.index}
							compatible={isAudioCompatible(capabilities, stream)}
							onSelect={() => onSelect(stream)}
						/>
					))
				)}
			</div>
		</div>
	);
}

function SubtitleTrackRow({ subtitle, selected, onSelect }: { subtitle: SubtitleOption; selected: boolean; onSelect: () => void }) {
	const isBitmap = isBitmapSubtitle(subtitle.format);
	const reasonId = useId();

	return (
		<>
			<button
				type="button"
				aria-pressed={selected}
				aria-disabled={isBitmap || undefined}
				aria-describedby={isBitmap ? reasonId : undefined}
				onClick={() => {
					// A bitmap track stays focusable so its reason is announced; it never selects.
					if (!isBitmap) onSelect();
				}}
				className={cn(
					"group hover:bg-muted/40 flex w-full items-center gap-3 px-3 py-3 text-left text-sm transition-colors",
					selected ? "text-foreground font-semibold" : "text-muted-foreground hover:text-foreground",
					isBitmap && "hover:text-muted-foreground cursor-not-allowed opacity-50 hover:bg-transparent",
				)}
			>
				<div className="flex size-4 shrink-0 items-center justify-center">
					{selected ? <Check className="text-primary size-4" aria-hidden="true" /> : null}
				</div>
				<div className="flex min-w-0 flex-1 items-center justify-between gap-2">
					<span className="min-w-0 break-words">{formatSubtitleLabel(subtitle)}</span>
					<SubtitleTrackBadges subtitle={subtitle} />
				</div>
			</button>
			{isBitmap && (
				<span id={reasonId} className="sr-only">
					{m.player_pgs_vobsub_unsupported()}
				</span>
			)}
		</>
	);
}

function SubtitlesColumn({
	visibleSubtitles,
	hasSubtitles,
	isLoading,
	selectedSubtitleId,
	hiddenCount,
	showIncompatible,
	preferredOnly,
	hasPreferredLanguages,
	onToggleIncompatible,
	onTogglePreferredOnly,
	onSelect,
	onStyling,
	onSearch,
}: {
	visibleSubtitles: SubtitleOption[];
	hasSubtitles: boolean;
	isLoading: boolean;
	selectedSubtitleId: string | undefined;
	hiddenCount: number;
	showIncompatible: boolean;
	preferredOnly: boolean;
	hasPreferredLanguages: boolean;
	onToggleIncompatible: () => void;
	onTogglePreferredOnly: () => void;
	onSelect: (id?: string) => void;
	onStyling: () => void;
	onSearch: () => void;
}) {
	const showNoSubtitles = !(isLoading || hasSubtitles);

	return (
		<div className="flex flex-col">
			<div className="flex items-center justify-between gap-2">
				<div className="bg-muted/80 text-foreground flex-1 rounded-md px-4 py-2 text-center text-sm font-semibold tracking-wide shadow-xs">
					{m.admin_nav_subtitles()}
				</div>
				{hiddenCount > 0 && (
					<CompatibilityToggleButton
						hiddenCount={hiddenCount}
						isShown={showIncompatible}
						onToggle={onToggleIncompatible}
						label={m.player_subtitles_word()}
					/>
				)}
			</div>
			{hasPreferredLanguages && (
				<button
					type="button"
					aria-pressed={preferredOnly}
					onClick={onTogglePreferredOnly}
					className={cn(
						"mt-2 inline-flex min-h-10 items-center self-start rounded-full px-3 py-1 text-xs transition-colors sm:min-h-0",
						preferredOnly ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
					)}
				>
					{m.player_subtitles_preferred_only()}
				</button>
			)}
			<div className="custom-scrollbar divide-border/15 mt-3 max-h-[48vh] divide-y overflow-y-auto pr-1">
				<button
					type="button"
					aria-pressed={!selectedSubtitleId}
					onClick={() => onSelect()}
					className={cn(
						"group hover:bg-muted/40 flex w-full items-center gap-3 px-3 py-3 text-left text-sm transition-colors",
						!selectedSubtitleId ? "text-foreground font-semibold" : "text-muted-foreground hover:text-foreground",
					)}
				>
					<div className="flex size-4 shrink-0 items-center justify-center">
						{!selectedSubtitleId ? <Check className="text-primary size-4" aria-hidden="true" /> : null}
					</div>
					<span>{m.common_disabled()}</span>
				</button>

				{isLoading && (
					<div className="text-muted-foreground flex items-center gap-2 px-3 py-3 text-sm" aria-busy="true">
						<Spinner aria-hidden="true" />
						<span>{m.components_states_loading()}</span>
					</div>
				)}

				{showNoSubtitles && (
					<p className="text-muted-foreground px-3 py-3 text-sm" role="status">
						{m.player_no_subtitles_available()}
					</p>
				)}

				{visibleSubtitles.map((subtitle) => (
					<SubtitleTrackRow
						key={subtitle.id}
						subtitle={subtitle}
						selected={selectedSubtitleId === subtitle.id}
						onSelect={() => onSelect(subtitle.id)}
					/>
				))}
			</div>

			<div className="border-border/30 mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
				<Button tone="muted" type="button" variant="ghost" size="sm" onClick={onStyling}>
					<SlidersHorizontal className="mr-1.5 size-3.5" />
					{m.player_sub_style_position()}
				</Button>
				<Button tone="muted" type="button" variant="ghost" size="sm" onClick={onSearch}>
					<Search className="mr-1.5 size-3.5" />
					{m.player_subtitles_search_online()}
				</Button>
			</div>
		</div>
	);
}

function SubtitlePreview({
	subtitleSize,
	subtitleColor,
	subtitleBackground,
	subtitleFont,
	subtitleOutline,
	subtitleScale,
}: {
	subtitleSize: SubtitleSize;
	subtitleColor: SubtitleColor;
	subtitleBackground: SubtitleBackground;
	subtitleFont: SubtitleFont;
	subtitleOutline: SubtitleOutline;
	subtitleScale: number;
}) {
	return (
		<div
			className="border-border/50 relative mt-5 flex h-28 w-full items-center justify-center rounded-xl border bg-black/90 p-4 shadow-inner"
			style={subtitleOverlayStyle(subtitleScale)}
		>
			<span className="text-muted-foreground/60 absolute top-2.5 left-3 font-mono text-[0.625rem] tracking-wider uppercase">
				{m.player_live_preview()}
			</span>
			<span
				className={cn(
					"px-3 py-1 font-semibold transition-[border-color,background-color,color,box-shadow]",
					SUBTITLE_FONT_CLASSES[subtitleFont],
					SUBTITLE_OUTLINE_CLASSES[subtitleOutline],
					subtitleColor === "white" && "text-white",
					subtitleColor === "yellow" && "text-amber-300",
					subtitleColor === "cyan" && "text-cyan-300",
					subtitleColor === "green" && "text-emerald-300",
					subtitleBackground === "semi" && "rounded bg-black/70",
					subtitleBackground === "solid" && "rounded bg-black",
					subtitleBackground === "none" && "bg-transparent shadow-[0_2px_4px_rgba(0,0,0,0.9)]",
				)}
				style={{ fontSize: `calc(${SUBTITLE_PREVIEW_SIZES[subtitleSize]} * var(--rv-subtitle-size-scale, 1))` }}
			>
				{m.player_sample_subtitle_player()}
			</span>
		</div>
	);
}

function StylingTab({
	subtitleSize,
	subtitlePosition,
	subtitleColor,
	subtitleBackground,
	subtitleFont,
	subtitleOutline,
	subtitleScale,
	updateSubtitlePreferences,
}: {
	subtitleSize: SubtitleSize;
	subtitlePosition: SubtitlePosition;
	subtitleColor: SubtitleColor;
	subtitleBackground: SubtitleBackground;
	subtitleFont: SubtitleFont;
	subtitleOutline: SubtitleOutline;
	subtitleScale: number;
	updateSubtitlePreferences: (prefs: Partial<SubtitlePreferences>) => Promise<void>;
}) {
	return (
		<TabsContent value="styling" className="mt-0 space-y-5 py-1">
			<div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
				<div className="space-y-2">
					<h3 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{m.player_size()}</h3>
					<OptionButtonGroup
						options={SUBTITLE_SIZES}
						value={subtitleSize}
						onSelect={(value) => detach(() => updateSubtitlePreferences({ subtitleSize: value }))}
					/>
				</div>

				<div className="space-y-2">
					<h3 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{m.player_position_heading()}</h3>
					<OptionButtonGroup
						options={SUBTITLE_POSITIONS}
						value={subtitlePosition}
						onSelect={(value) => detach(() => updateSubtitlePreferences({ subtitlePosition: value }))}
					/>
				</div>

				<div className="space-y-2">
					<h3 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{m.player_text_color()}</h3>
					<OptionButtonGroup
						options={SUBTITLE_COLORS}
						value={subtitleColor}
						onSelect={(value) => detach(() => updateSubtitlePreferences({ subtitleColor: value }))}
					/>
				</div>

				<div className="space-y-2">
					<h3 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{m.user_background_style()}</h3>
					<OptionButtonGroup
						options={SUBTITLE_BACKGROUNDS}
						value={subtitleBackground}
						onSelect={(value) => detach(() => updateSubtitlePreferences({ subtitleBackground: value }))}
					/>
				</div>
			</div>

			<div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
				<div className="space-y-2">
					<h3 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{m.player_subtitle_font_family()}</h3>
					<OptionButtonGroup options={SUBTITLE_FONT_OPTIONS} value={subtitleFont} onSelect={storeSubtitleFont} />
				</div>

				<div className="space-y-2">
					<h3 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{m.player_subtitle_outline_heading()}</h3>
					<OptionButtonGroup options={SUBTITLE_OUTLINE_OPTIONS} value={subtitleOutline} onSelect={storeSubtitleOutline} />
				</div>

				<div className="space-y-2">
					<h3 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{m.player_subtitle_scale_heading()}</h3>
					<p className="text-primary font-mono text-sm font-semibold">{m.player_subtitle_scale_value({ percent: subtitleScale })}</p>
					<input
						type="range"
						min={SUBTITLE_SCALE_MIN}
						max={SUBTITLE_SCALE_MAX}
						step={SUBTITLE_SCALE_STEP}
						value={subtitleScale}
						aria-label={m.player_subtitle_scale_slider()}
						className="focus-visible:ring-primary h-8 w-full cursor-pointer accent-current focus-visible:ring-2 focus-visible:outline-none"
						onChange={(event) => storeSubtitleScale(Number(event.target.value))}
					/>
				</div>
			</div>

			<SubtitlePreview
				subtitleSize={subtitleSize}
				subtitleColor={subtitleColor}
				subtitleBackground={subtitleBackground}
				subtitleFont={subtitleFont}
				subtitleOutline={subtitleOutline}
				subtitleScale={subtitleScale}
			/>
		</TabsContent>
	);
}

function SyncTab({
	subtitleOffset,
	offsetStatus,
	adjustSubtitleOffset,
	setSubtitleOffset,
}: {
	subtitleOffset: number;
	offsetStatus: string;
	adjustSubtitleOffset: (delta: number) => void;
	setSubtitleOffset: (value: number) => void;
}) {
	return (
		<TabsContent value="sync" className="mt-0 space-y-6 py-2">
			<div className="flex flex-col gap-6">
				<Card variant="muted" padding="roomy" className="items-center justify-center text-center">
					<span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{m.player_subtitle_offset_field()}</span>
					<div className="mt-2 flex items-baseline gap-1">
						<span className="text-primary font-mono text-4xl font-black tracking-tight">
							{subtitleOffset > 0 ? `+${subtitleOffset.toFixed(1)}` : subtitleOffset.toFixed(1)}
						</span>
						<span className="text-muted-foreground text-lg font-semibold">{m.player_seconds_word()}</span>
					</div>
					<p className="text-muted-foreground mt-2 max-w-md text-xs">{offsetStatus}</p>
				</Card>

				<div className="space-y-2">
					<h3 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{m.player_quick_fix()}</h3>
					<div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => adjustSubtitleOffset(-1.0)}
							aria-label={m.player_delay_minus_1()}
						>
							<Minus className="text-destructive size-3" /> {m.player_delay_1_second()}
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => adjustSubtitleOffset(-0.1)}
							aria-label={m.player_delay_minus_point1()}
						>
							<Minus className="text-destructive size-3" /> {m.player_delay_point_1_second()}
						</Button>
						<Button
							type="button"
							variant={subtitleOffset === 0 ? "secondary" : "outline"}
							size="sm"
							className="col-span-2 sm:col-span-1"
							onClick={() => setSubtitleOffset(0)}
							disabled={subtitleOffset === 0}
						>
							<RotateCcw className="size-3" /> {m.player_reset_zero()}
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => adjustSubtitleOffset(0.1)}
							aria-label={m.player_delay_plus_point1()}
						>
							<Plus className="text-success size-3" /> {m.player_delay_point_1_second()}
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => adjustSubtitleOffset(1.0)}
							aria-label={m.player_delay_plus_1()}
						>
							<Plus className="text-success size-3" /> {m.player_delay_1_second()}
						</Button>
					</div>
				</div>

				<div className="space-y-3 pt-2">
					<div className="text-muted-foreground flex justify-between text-xs">
						<span>{m.player_seek_earlier_10s()}</span>
						<span>{m.player_offset_zero()}</span>
						<span>{m.player_seek_later_10s()}</span>
					</div>
					<Slider
						min={-10}
						max={10}
						step={0.1}
						aria-label={m.player_subtitle_offset_field()}
						value={[subtitleOffset]}
						onValueChange={(val) => {
							const next: unknown = Array.isArray(val) ? val[0] : val;
							if (typeof next === "number") {
								setSubtitleOffset(Math.round(next * 10) / 10);
							}
						}}
					/>
				</div>

				<Card size="xs" variant="subtle" padding="compact">
					<div className="text-foreground flex items-center gap-2 font-medium">
						<Timer className="text-primary size-4" />
						<span>{m.player_shortcuts_on_the_fly()}</span>
					</div>
					<p className="mt-1 leading-relaxed">
						{m.player_shortcuts_subtitle_timing_press()} <Kbd>{"G"}</Kbd> {m.player_shortcuts_subtitle_timing_advance()} <Kbd>{"H"}</Kbd>{" "}
						{m.player_shortcuts_subtitle_timing_delay()}
					</p>
				</Card>
			</div>
		</TabsContent>
	);
}

export function PlayerAudioSubtitlesDialog({
	open: openProp,
	onOpenChange: onOpenChangeProp,
	finalFocusRef,
}: {
	/** Controlled mode (footer shell): the trigger lives in the chrome and this renders only the dialog. Omit both for the standalone trigger+dialog. */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	finalFocusRef?: RefObject<HTMLElement | null>;
} = {}) {
	const { audioStreams, selectedAudioStream, onAudioStreamChange } = usePlayerSettings();
	const capabilities = useClientCapabilities();
	const {
		subtitles,
		isSubtitlesLoading,
		preferredSubtitleLanguages,
		selectedSubtitleId,
		setSelectedSubtitleId,
		subtitleSize,
		subtitlePosition,
		subtitleColor,
		subtitleBackground,
		updateSubtitlePreferences,
		subtitleOffset,
		setSubtitleOffset,
		adjustSubtitleOffset,
	} = usePlayerSubtitles();
	const subtitleFont = useSubtitleFont();
	const subtitleOutline = useSubtitleOutline();
	const subtitleScale = useSubtitleScale();

	const [internalOpen, setInternalOpen] = useState(false);
	const isControlled = openProp !== undefined;
	const isOpen = openProp ?? internalOpen;
	const setIsOpen = onOpenChangeProp ?? setInternalOpen;
	const [pendingAssSubtitleId, setPendingAssSubtitleId] = useState<string | undefined>();
	const [activeTab, setActiveTab] = useState<DialogTab>("media");
	const [showIncompatibleAudio, setShowIncompatibleAudio] = useState(false);
	const [showIncompatibleSubtitles, setShowIncompatibleSubtitles] = useState(false);
	const [preferredOnlySubtitles, setPreferredOnlySubtitles] = useState(false);

	const audioSplit = splitByCompatibility(audioStreams, (stream) => isAudioCompatible(capabilities, stream));
	const visibleAudioStreams = showIncompatibleAudio ? audioStreams : audioSplit.visible;

	const subtitleSplit = splitByCompatibility(subtitles, isSubtitleCompatible);
	const compatibleSubtitles = showIncompatibleSubtitles ? subtitles : subtitleSplit.visible;
	const visibleSubtitles = preferredOnlySubtitles
		? compatibleSubtitles.filter((subtitle) => isPreferredLanguage(subtitle.language, preferredSubtitleLanguages))
		: compatibleSubtitles;

	const offsetStatus = resolveOffsetStatus(subtitleOffset);

	const selectSubtitle = (id?: string) => {
		const subtitle = subtitles.find((candidate) => candidate.id === id);
		if (subtitle && needsAssBurnInConfirmation(subtitle)) setPendingAssSubtitleId(subtitle.id);
		else setSelectedSubtitleId(id);
	};

	const handleOpenChange = (open: boolean) => {
		setIsOpen(open);
		if (open) {
			// Incompatible tracks default back to hidden on every open.
			setShowIncompatibleAudio(false);
			setShowIncompatibleSubtitles(false);
		}
	};

	return (
		<Dialog open={isOpen} onOpenChange={handleOpenChange}>
			{!isControlled && (
				<PlayerControlButton
					description={m.player_audio_subtitles()}
					ariaLabel={m.player_audio_subtitles()}
					render={<DialogTrigger aria-label={m.player_audio_subtitles()} />}
				>
					<Subtitles className="size-5" aria-hidden="true" />
				</PlayerControlButton>
			)}

			<DialogContent finalFocus={finalFocusRef} size="4xl" mobile="panel" className="max-h-[85vh] w-full">
				<DialogHeader className="mb-3">
					<DialogTitle>{m.player_audio_subtitles()}</DialogTitle>
					<DialogDescription>{m.player_pick_preferred_tracks()}</DialogDescription>
				</DialogHeader>

				<Tabs
					value={activeTab}
					onValueChange={(val) => {
						const tab = parseDialogTab(String(val));
						if (tab) setActiveTab(tab);
					}}
					className="w-full min-w-0"
				>
					<DialogTabsList subtitleOffset={subtitleOffset} />

					{/* Main two-column view: audio on the left, subtitles on the right */}
					<TabsContent value="media" className="mt-0">
						<div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-10">
							<AudioColumn
								visibleStreams={visibleAudioStreams}
								selectedStream={selectedAudioStream}
								capabilities={capabilities}
								hiddenCount={audioSplit.hiddenCount}
								showIncompatible={showIncompatibleAudio}
								onToggleIncompatible={() => setShowIncompatibleAudio((value) => !value)}
								onSelect={(stream) => onAudioStreamChange(stream.index)}
							/>
							<SubtitlesColumn
								visibleSubtitles={visibleSubtitles}
								hasSubtitles={subtitles.length > 0}
								isLoading={isSubtitlesLoading}
								selectedSubtitleId={selectedSubtitleId}
								hiddenCount={subtitleSplit.hiddenCount}
								showIncompatible={showIncompatibleSubtitles}
								preferredOnly={preferredOnlySubtitles}
								hasPreferredLanguages={preferredSubtitleLanguages.length > 0}
								onToggleIncompatible={() => setShowIncompatibleSubtitles((value) => !value)}
								onTogglePreferredOnly={() => setPreferredOnlySubtitles((value) => !value)}
								onSelect={selectSubtitle}
								onStyling={() => setActiveTab("styling")}
								onSearch={() => setActiveTab("search")}
							/>
						</div>
					</TabsContent>

					<StylingTab
						subtitleSize={subtitleSize}
						subtitlePosition={subtitlePosition}
						subtitleColor={subtitleColor}
						subtitleBackground={subtitleBackground}
						subtitleFont={subtitleFont}
						subtitleOutline={subtitleOutline}
						subtitleScale={subtitleScale}
						updateSubtitlePreferences={updateSubtitlePreferences}
					/>

					<SyncTab
						subtitleOffset={subtitleOffset}
						offsetStatus={offsetStatus}
						adjustSubtitleOffset={adjustSubtitleOffset}
						setSubtitleOffset={setSubtitleOffset}
					/>

					<TabsContent value="search" className="mt-0 py-2">
						<PlayerSubtitleSearchPanel />
					</TabsContent>
				</Tabs>

				<AssBurnInConfirmation
					open={pendingAssSubtitleId !== undefined}
					onCancel={() => setPendingAssSubtitleId(undefined)}
					onConfirm={() => {
						if (pendingAssSubtitleId) setSelectedSubtitleId(pendingAssSubtitleId);
						setPendingAssSubtitleId(undefined);
					}}
				/>
			</DialogContent>
		</Dialog>
	);
}
