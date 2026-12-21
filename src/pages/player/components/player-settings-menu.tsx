import { useNavigate, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { Check, Keyboard, RotateCcw, Settings, SlidersHorizontal } from "lucide-react";
import { type ReactNode, type RefObject, useState } from "react";

import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useLibraryLookup } from "@/client/hooks/use-libraries";
import { useMediaFilesByEpisode, useMediaFilesByMetadata } from "@/client/hooks/use-media";
import { useProfilePreferences } from "@/client/hooks/use-profile-preferences";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import {
	useAspectMode,
	useAudioDelay,
	useChapterThumbnailInterval,
	usePreviewMode,
	useSeekStep,
	useTimeLabels,
	useTvSeekMode,
} from "../hooks/use-player-local-preferences";
import { usePlayerActions, usePlayerInfo, usePlayerMarkers, usePlayerSettings, usePlayerVolume } from "../player-context";
import { setAudioDelay } from "../utils/player-audio-delay";
import type { AspectMode, ChapterThumbnailInterval, TvSeekMode } from "../utils/player-preferences.storage";
import {
	CHAPTER_THUMBNAIL_INTERVAL_OPTIONS,
	storeAspectMode,
	storeChapterThumbnailInterval,
	storePreviewMode,
	storeSeekStep,
	storeTimeLabels,
	storeTvSeekMode,
	TV_SEEK_MODES,
} from "../utils/player-preferences.storage";
import { PREVIEW_MODES, type PreviewMode } from "../utils/player-preview";
import { findRecapMarker } from "../utils/player-recap";
import { PLAYBACK_SPEED_STEPS } from "../utils/player-speed";
import { TIME_LABEL_SLOTS, type TimeLabelSlot } from "../utils/player-time-labels";
import { getVersionLabel } from "../utils/player-utils";
import { AudioDelayControl } from "./player-audio-delay-control";
import { PlayerControlButton } from "./player-control-button";
import { PlayerShortcutsDialog } from "./player-shortcuts-dialog";
import { SubtitleDelayControl } from "./player-subtitle-delay-control";

const SEEK_STEP_OPTIONS = [15, 30] as const;

type SettingsTab = "playback" | "audio" | "display" | "behavior";
interface VersionFileLike {
	id: string;
	fileName: string;
	size?: number | null;
	libraryId: string;
	edition?: string | null;
	qualityTag?: string | null;
	source?: string | null;
	isDefault?: boolean | null;
}

const SETTINGS_TABS: ReadonlyArray<{ value: SettingsTab; readonly label: string }> = [
	{
		value: "playback",
		get label() {
			return m.player_settings_tab_playback();
		},
	},
	{
		value: "audio",
		get label() {
			return m.player_settings_tab_audio_subtitles();
		},
	},
	{
		value: "display",
		get label() {
			return m.player_settings_tab_display();
		},
	},
	{
		value: "behavior",
		get label() {
			return m.player_settings_tab_behavior();
		},
	},
];

function chapterThumbnailLabel(interval: ChapterThumbnailInterval): string {
	return interval === 0 ? m.player_chapter_thumbnails_off() : m.player_chapter_thumbnails_option({ seconds: interval });
}

function previewModeLabel(mode: PreviewMode): string {
	if (mode === "filmstrip") return m.player_preview_mode_filmstrip();
	if (mode === "single") return m.player_preview_mode_single();
	if (mode === "prefetch") return m.player_preview_mode_prefetch();

	return m.player_preview_mode_pause();
}

function tvSeekModeLabel(mode: TvSeekMode): string {
	return mode === "chapter" ? m.player_tv_seek_chapter() : m.player_tv_seek_seconds({ seconds: mode });
}

function timeLabelSlotLabel(slot: TimeLabelSlot): string {
	if (slot === "elapsed") return m.player_time_labels_elapsed();
	if (slot === "remaining") return m.player_time_labels_remaining();
	if (slot === "total") return m.player_time_labels_total();

	return m.player_time_labels_end();
}

function resolveSettingsTab(value: string | null): SettingsTab | undefined {
	if (value === "playback" || value === "audio" || value === "display" || value === "behavior") return value;

	return undefined;
}

function versionSearch(collection: boolean, collectionId: string | undefined) {
	return collection ? { collection: true, ...(collectionId ? { collectionId } : {}) } : {};
}

const ASPECT_OPTIONS: ReadonlyArray<{ value: AspectMode; readonly label: string }> = [
	{
		value: "fit",
		get label() {
			return m.player_aspect_fit();
		},
	},
	{
		value: "fill",
		get label() {
			return m.player_aspect_fill();
		},
	},
	{
		value: "stretch",
		get label() {
			return m.player_aspect_stretch();
		},
	},
	{
		value: "zoom",
		get label() {
			return m.player_aspect_zoom();
		},
	},
];

const QUALITY_OPTIONS: ReadonlyArray<{
	value: "auto" | "5000" | "2500" | "1200";
	bitrate: number | undefined;
	readonly label: string;
}> = [
	{
		value: "auto",
		bitrate: undefined,
		get label() {
			return m.player_quality_auto();
		},
	},
	{
		value: "5000",
		bitrate: 5000,
		get label() {
			return m.player_quality_high();
		},
	},
	{
		value: "2500",
		bitrate: 2500,
		get label() {
			return m.player_quality_hd();
		},
	},
	{
		value: "1200",
		bitrate: 1200,
		get label() {
			return m.player_saver();
		},
	},
];

function resolveActiveQualityLabel(maxBitrate: number | undefined): string {
	return QUALITY_OPTIONS.find((option) => option.bitrate === maxBitrate)?.label ?? m.player_quality_auto();
}

/** One setting group: a short heading, a one-line explanation and uniformly sized rows. */
function SettingsSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
	return (
		<section className="flex flex-col gap-2 px-1">
			<div className="flex flex-col gap-0.5">
				<h3 className="text-sm font-semibold">{title}</h3>
				<p className="text-muted-foreground text-xs leading-snug">{description}</p>
			</div>
			<div className="flex flex-col gap-0.5">{children}</div>
		</section>
	);
}

/** A selectable row shared by every discrete option (quality, speed step, aspect, …). */
function OptionRow({
	label,
	detail,
	selected,
	onSelect,
}: {
	label: ReactNode;
	detail?: string | undefined;
	selected: boolean;
	onSelect: () => void;
}) {
	return (
		<button
			type="button"
			aria-pressed={selected}
			onClick={onSelect}
			className={cn(
				"hover:bg-accent flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-left transition-colors",
				selected && "bg-primary/10",
			)}
		>
			<span className="flex min-w-0 flex-col gap-0.5">
				<span className="flex items-center gap-1.5 text-sm font-medium">{label}</span>
				{detail && <span className="text-muted-foreground text-xs">{detail}</span>}
			</span>
			{selected && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
		</button>
	);
}

/** An on/off row; the check mark shows the stored state. */
function PreferenceRow({
	label,
	checked,
	disabled,
	onToggle,
}: {
	label: string;
	checked: boolean;
	disabled: boolean;
	onToggle: () => void;
}) {
	return (
		<button
			type="button"
			aria-pressed={checked}
			disabled={disabled}
			onClick={onToggle}
			className="hover:bg-accent flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors disabled:pointer-events-none disabled:opacity-50"
		>
			{label}
			{checked && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
		</button>
	);
}

function SpeedSlider({
	playbackRate,
	onRateChange,
	className,
}: {
	playbackRate: number;
	onRateChange: (rate: number) => void;
	className?: string;
}) {
	// Percentage fill for the speed slider (0.25 → 3)
	const speedMin = PLAYBACK_SPEED_STEPS[0];
	const speedMax = Math.max(...PLAYBACK_SPEED_STEPS);
	const fillPercent = ((playbackRate - speedMin) / (speedMax - speedMin)) * 100;

	return (
		<div className={cn("relative flex h-10 items-center sm:h-8", className)}>
			<div className="bg-foreground/30 relative z-0 h-1.25 w-full rounded-sm">
				<div className="bg-primary absolute inset-y-0 left-0 rounded-sm transition-[width]" style={{ width: `${fillPercent}%` }} />
				<div className="absolute inset-0 flex items-center justify-between px-0">
					{PLAYBACK_SPEED_STEPS.map((step) => (
						<div key={step} className="bg-muted-foreground h-1.5 w-0.5 opacity-60" />
					))}
				</div>
			</div>
			<input
				type="range"
				min={speedMin}
				max={speedMax}
				step={0.25}
				value={playbackRate}
				aria-label={m.player_speed_playback_playbackrate_2({ playbackRate })}
				aria-valuemin={speedMin}
				aria-valuemax={speedMax}
				aria-valuenow={playbackRate}
				aria-valuetext={m.player_speed_activeevent_value({ speed: String(playbackRate) })}
				className="focus-visible:ring-primary [&::-moz-range-thumb]:bg-foreground [&::-webkit-slider-thumb]:border-border [&::-webkit-slider-thumb]:bg-foreground absolute inset-0 z-10 h-full w-full cursor-pointer appearance-none bg-transparent focus-visible:ring-2 focus-visible:outline-none [&::-moz-range-progress]:bg-transparent [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-track]:bg-transparent [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border"
				onChange={(e) => onRateChange(Number(e.target.value))}
			/>
		</div>
	);
}

/** Identical files on two mounted roots are one playable version, not two. */
function groupAvailableVersions<T extends VersionFileLike>(files: T[], currentId: string, libraryName: (id: string) => string | undefined) {
	const groups = new Map<string, T[]>();
	for (const file of files) {
		const key = `${file.fileName}|${file.size ?? "unknown"}`;
		const group = groups.get(key);
		if (group) group.push(file);
		else groups.set(key, [file]);
	}

	return [...groups.values()].flatMap((group) => {
		const file = group.find((candidate) => candidate.id === currentId) ?? group[0];
		if (!file) return [];

		return [
			{
				file,
				copies: group.length,
				libraries: [
					...new Set(
						group.flatMap((candidate) => {
							const name = libraryName(candidate.libraryId);

							return name ? [name] : [];
						}),
					),
				],
			},
		];
	});
}

function PlaybackTab({
	availableVersions,
	currentId,
	maxBitrate,
	playbackRate,
	onVersionSelect,
	onQualitySelect,
	onRateChange,
}: {
	availableVersions: Array<{ file: VersionFileLike; copies: number; libraries: string[] }>;
	currentId: string;
	maxBitrate: number | undefined;
	playbackRate: number;
	onVersionSelect: (id: string) => void;
	onQualitySelect: (value: string) => void;
	onRateChange: (rate: number) => void;
}) {
	return (
		<TabsContent value="playback" className="flex flex-col gap-4 pt-0">
			{availableVersions.length > 1 && (
				<>
					<SettingsSection
						title={m.player_version_named({ count: availableVersions.length })}
						description={m.player_settings_versions_description()}
					>
						{availableVersions.map(({ file, copies, libraries }, idx) => {
							const label = getVersionLabel(file.edition, file.qualityTag, idx);
							const meta = [
								file.qualityTag,
								file.source,
								libraries.join(" / "),
								copies > 1 ? m.web_file_copies_badge({ count: copies }) : undefined,
							]
								.filter(Boolean)
								.join(" • ");

							return (
								<OptionRow
									key={file.id}
									label={
										<>
											{label}
											{file.isDefault && <span className="text-primary text-[0.625rem]">{m.web_default()}</span>}
										</>
									}
									detail={meta || undefined}
									selected={file.id === currentId}
									onSelect={() => onVersionSelect(file.id)}
								/>
							);
						})}
					</SettingsSection>
					<Separator />
				</>
			)}

			<SettingsSection
				title={m.player_quality_label({ activeQualityLabel: resolveActiveQualityLabel(maxBitrate) })}
				description={m.player_settings_quality_description()}
			>
				{QUALITY_OPTIONS.map((option) => (
					<OptionRow
						key={option.value}
						label={option.label}
						selected={(maxBitrate ? String(maxBitrate) : "auto") === option.value}
						onSelect={() => onQualitySelect(option.value)}
					/>
				))}
			</SettingsSection>

			<Separator />

			<SettingsSection title={m.player_speed_playback_playbackrate({ playbackRate })} description={m.player_settings_speed_description()}>
				<SpeedSlider playbackRate={playbackRate} onRateChange={onRateChange} className="mx-2" />
			</SettingsSection>
		</TabsContent>
	);
}

function AudioTab({ audioDelay, mediaFileId, metadataId }: { audioDelay: number; mediaFileId: string; metadataId: string }) {
	return (
		<TabsContent value="audio" className="flex flex-col gap-4 pt-0">
			<SettingsSection title={m.player_audio_delay_heading()} description={m.player_settings_audio_delay_description()}>
				<AudioDelayControl value={audioDelay} onChange={setAudioDelay} className="mx-2" />
			</SettingsSection>

			<Separator />

			<SettingsSection title={m.player_subtitle_delay_heading()} description={m.player_settings_subtitle_delay_description()}>
				<SubtitleDelayControl mediaFileId={mediaFileId} metadataId={metadataId} className="mx-2" />
			</SettingsSection>
		</TabsContent>
	);
}

function DisplayTab({
	aspectMode,
	previewMode,
	hasChapters,
	chapterThumbnailInterval,
	profileId,
	timeLabels,
}: {
	aspectMode: AspectMode;
	previewMode: PreviewMode;
	hasChapters: boolean;
	chapterThumbnailInterval: ChapterThumbnailInterval;
	profileId: string | undefined;
	timeLabels: Record<TimeLabelSlot, boolean>;
}) {
	return (
		<TabsContent value="display" className="flex flex-col gap-4 pt-0">
			<Separator />

			<SettingsSection title={m.player_aspect_heading()} description={m.player_settings_aspect_description()}>
				{ASPECT_OPTIONS.map((option) => (
					<OptionRow
						key={option.value}
						label={option.label}
						selected={aspectMode === option.value}
						onSelect={() => storeAspectMode(option.value)}
					/>
				))}
			</SettingsSection>
			<SettingsSection title={m.player_preview_mode_heading()} description={m.player_settings_preview_description()}>
				{PREVIEW_MODES.map((mode) => (
					<OptionRow key={mode} label={previewModeLabel(mode)} selected={previewMode === mode} onSelect={() => storePreviewMode(mode)} />
				))}
			</SettingsSection>

			{hasChapters && (
				<>
					<Separator />
					<SettingsSection title={m.player_chapter_thumbnails_heading()} description={m.player_chapter_thumbnails_hint()}>
						{CHAPTER_THUMBNAIL_INTERVAL_OPTIONS.map((option) => (
							<OptionRow
								key={option}
								label={chapterThumbnailLabel(option)}
								selected={chapterThumbnailInterval === option}
								onSelect={() => storeChapterThumbnailInterval(option, profileId)}
							/>
						))}
					</SettingsSection>
				</>
			)}

			<Separator />

			<SettingsSection title={m.player_time_labels_heading()} description={m.player_settings_time_labels_description()}>
				{TIME_LABEL_SLOTS.map((slot) => (
					<PreferenceRow
						key={slot}
						label={timeLabelSlotLabel(slot)}
						checked={timeLabels[slot]}
						disabled={false}
						onToggle={() => storeTimeLabels({ ...timeLabels, [slot]: !timeLabels[slot] })}
					/>
				))}
			</SettingsSection>
		</TabsContent>
	);
}

function ActionRow({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="hover:bg-accent flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors"
		>
			{icon}
			{label}
		</button>
	);
}

function BehaviorTab({
	seekStep,
	tvSeekMode,
	preferences,
	canEditPreferences,
	hasRecapMarker,
	onOpenEqualizer,
	onReplayRecap,
	onOpenShortcuts,
	onToggleAutoplay,
	onToggleAutoSkipIntro,
	shortcutsDisabled,
	onShortcutsDisabledChange,
}: {
	seekStep: number;
	tvSeekMode: TvSeekMode;
	preferences: { autoplay?: boolean; autoSkipIntro?: boolean } | undefined;
	canEditPreferences: boolean;
	hasRecapMarker: boolean;
	onOpenEqualizer: (() => void) | undefined;
	onReplayRecap: () => void;
	onOpenShortcuts: () => void;
	onToggleAutoplay: () => void;
	onToggleAutoSkipIntro: () => void;
	shortcutsDisabled: boolean;
	onShortcutsDisabledChange?: (disabled: boolean) => void;
}) {
	return (
		<TabsContent value="behavior" className="flex flex-col gap-4 pt-0">
			<Separator />

			<SettingsSection title={m.player_seek_step_heading()} description={m.player_settings_seek_description()}>
				{SEEK_STEP_OPTIONS.map((step) => (
					<OptionRow
						key={step}
						label={m.player_seek_step_description({ seconds: step })}
						selected={seekStep === step}
						onSelect={() => storeSeekStep(step)}
					/>
				))}
				<p className="text-muted-foreground px-3 pt-1 text-xs">{m.player_frame_step_hint()}</p>
			</SettingsSection>
			<Separator />

			<SettingsSection title={m.player_tv_seek_heading()} description={m.player_tv_seek_hint()}>
				{TV_SEEK_MODES.map((mode) => (
					<OptionRow
						key={String(mode)}
						label={tvSeekModeLabel(mode)}
						selected={tvSeekMode === mode}
						onSelect={() => storeTvSeekMode(mode)}
					/>
				))}
			</SettingsSection>
			<SettingsSection title={m.player_settings_automation_heading()} description={m.player_settings_automation_description()}>
				<PreferenceRow
					label={m.admin_users_autoplay_next()}
					checked={preferences?.autoplay ?? false}
					disabled={!canEditPreferences}
					onToggle={onToggleAutoplay}
				/>
				<PreferenceRow
					label={m.user_auto_skip_intro_label()}
					checked={preferences?.autoSkipIntro ?? false}
					disabled={!canEditPreferences}
					onToggle={onToggleAutoSkipIntro}
				/>
			</SettingsSection>

			{hasRecapMarker && (
				<>
					<Separator />
					<SettingsSection title={m.player_replay_recap()} description={m.player_settings_replay_recap_description()}>
						<ActionRow
							icon={<RotateCcw className="text-muted-foreground size-4" aria-hidden="true" />}
							label={m.player_replay_recap()}
							onClick={onReplayRecap}
						/>
					</SettingsSection>
				</>
			)}

			{onOpenEqualizer && (
				<>
					<Separator />
					<SettingsSection title={m.player_audio_equalizer()} description={m.player_settings_equalizer_description()}>
						<ActionRow
							icon={<SlidersHorizontal className="text-muted-foreground size-4" aria-hidden="true" />}
							label={m.player_audio_equalizer()}
							onClick={onOpenEqualizer}
						/>
					</SettingsSection>
				</>
			)}

			<Separator />

			<SettingsSection title={m.player_shortcuts()} description={m.player_settings_shortcuts_description()}>
				<button
					type="button"
					aria-pressed={!shortcutsDisabled}
					onClick={() => onShortcutsDisabledChange?.(!shortcutsDisabled)}
					className="hover:bg-accent flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors"
				>
					<span className="flex items-center gap-2.5">
						<Keyboard className="text-muted-foreground size-4" aria-hidden="true" />
						{m.player_shortcuts_enabled_status()}
					</span>
					{!shortcutsDisabled && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
				</button>
				<ActionRow
					icon={<Keyboard className="text-muted-foreground size-4" aria-hidden="true" />}
					label={m.player_list_shortcut_key()}
					onClick={onOpenShortcuts}
				/>
			</SettingsSection>
		</TabsContent>
	);
}

export function PlayerSettingsMenu({
	onOpenShortcuts,
	onOpenEqualizer,
	shortcutsDisabled = false,
	onShortcutsDisabledChange,
	open: openProp,
	onOpenChange: onOpenChangeProp,
	finalFocusRef,
}: {
	onOpenShortcuts?: () => void;
	onOpenEqualizer?: () => void;
	shortcutsDisabled?: boolean;
	onShortcutsDisabledChange?: (disabled: boolean) => void;
	/** Controlled mode (footer shell): the trigger lives in the chrome and this renders only the dialog. Omit both for the standalone trigger+dialog. */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	finalFocusRef?: RefObject<HTMLElement | null>;
} = {}) {
	const navigate = useNavigate();
	const [internalOpen, setInternalOpen] = useState(false);
	const isControlled = openProp !== undefined;
	const settingsOpen = openProp ?? internalOpen;
	const setSettingsOpen = onOpenChangeProp ?? setInternalOpen;
	const [activeTab, setActiveTab] = useState<SettingsTab>("playback");
	const [localShortcutsOpen, setLocalShortcutsOpen] = useState(false);
	const handleOpenShortcuts = onOpenShortcuts ?? (() => setLocalShortcutsOpen(true));
	const info = usePlayerInfo();
	const { maxBitrate, onQualityChange } = usePlayerSettings();
	const { playbackRate } = usePlayerVolume();
	const actions = usePlayerActions();
	const { markers, replayRecap } = usePlayerMarkers();
	const hasRecapMarker = findRecapMarker(markers, info.mediaFileId) !== undefined;
	const seekStep = useSeekStep();
	const aspectMode = useAspectMode();
	const audioDelay = useAudioDelay();
	const { profile } = useCurrentUser();
	const chapterThumbnailInterval = useChapterThumbnailInterval(profile?.id);
	const previewMode = usePreviewMode();
	const tvSeekMode = useTvSeekMode();
	const timeLabels = useTimeLabels();
	const hasChapters = (info.chapters?.length ?? 0) > 0;
	const { preferences, updatePreferences, isSaving } = useProfilePreferences(profile?.id);
	// Autoplay and skip-intro are profile preferences; the player reads them live, so a flip applies right away.
	const canEditPreferences = Boolean(preferences) && !isSaving;
	const toggleAutoplay = () => {
		if (preferences) detach(updatePreferences({ autoplay: !preferences.autoplay }));
	};
	const toggleAutoSkipIntro = () => {
		if (preferences) detach(updatePreferences({ autoSkipIntro: !preferences.autoSkipIntro }));
	};

	// File-version queries only while the settings panel is open.
	const { data: episodeFiles = [] } = useMediaFilesByEpisode(info.episodeId, { enabled: settingsOpen });
	const { data: metadataFiles = [] } = useMediaFilesByMetadata(!info.episodeId ? info.metadataId : null, { enabled: settingsOpen });
	const availableFiles = info.episodeId ? episodeFiles : metadataFiles;
	// Rows carry only libraryId; names are resolved from the catalog while the settings are open.
	const { library } = useLibraryLookup({ enabled: settingsOpen });
	const availableVersions = groupAvailableVersions(availableFiles, info.mediaFileId, (id) => library(id)?.name);

	// A version switch inside a collection stays in that collection's context.
	const { collection, collectionId } = useSearch({ from: "/player/$id" });
	const selectVersion = (newId: string) => {
		if (newId && newId !== info.mediaFileId) {
			detach(() => navigate({ to: "/player/$id", params: { id: newId }, search: versionSearch(Boolean(collection), collectionId) }));
		}
	};

	const closeSettings = () => {
		setSettingsOpen(false);
		setActiveTab("playback");
	};
	const openFromSettings = (open: (() => void) | undefined) => () => {
		closeSettings();
		open?.();
	};

	return (
		<>
			<Dialog
				open={settingsOpen}
				onOpenChange={(open) => {
					if (open) setSettingsOpen(true);
					else closeSettings();
				}}
			>
				{!isControlled && (
					<PlayerControlButton
						description={m.player_settings_word()}
						ariaLabel={m.player_settings_heading()}
						render={<DialogTrigger aria-label={m.player_settings_heading()} />}
					>
						<Settings className="size-5" aria-hidden="true" />
					</PlayerControlButton>
				)}

				{/* One panel on every viewport: centered dialog on desktop, bottom sheet on phones. */}
				<DialogContent finalFocus={finalFocusRef} size="xl" className="flex max-h-[85svh] overflow-hidden p-0 max-sm:overflow-hidden">
					<div className="flex min-h-0 flex-1 flex-col gap-3 p-4 max-sm:pb-0">
						<DialogHeader>
							<div className="flex flex-col gap-1 pr-6">
								<DialogTitle>{m.player_settings_heading()}</DialogTitle>
								<DialogDescription>{m.player_settings_description()}</DialogDescription>
							</div>
						</DialogHeader>

						<Tabs
							value={activeTab}
							onValueChange={(value) => {
								const tab = resolveSettingsTab(String(value));
								if (tab) setActiveTab(tab);
							}}
							className="min-h-0 flex-1 gap-0"
						>
							<TabsList className="grid w-full shrink-0 grid-cols-2 gap-1 group-data-horizontal/tabs:h-auto sm:grid-cols-4 sm:group-data-horizontal/tabs:h-auto">
								{SETTINGS_TABS.map((tab) => (
									<TabsTrigger key={tab.value} value={tab.value} size="comfortable" className="min-h-11">
										{tab.label}
									</TabsTrigger>
								))}
							</TabsList>

							{/* Only the active tab is mounted; this is the single scroll area. */}
							<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-4 pr-1">
								<PlaybackTab
									availableVersions={availableVersions}
									currentId={info.mediaFileId}
									maxBitrate={maxBitrate}
									playbackRate={playbackRate}
									onVersionSelect={selectVersion}
									onQualitySelect={(value) => onQualityChange(value === "auto" ? undefined : Number(value))}
									onRateChange={(rate) => actions.setPlaybackRate(rate)}
								/>

								<AudioTab audioDelay={audioDelay} mediaFileId={info.mediaFileId} metadataId={info.metadataId} />

								<DisplayTab
									aspectMode={aspectMode}
									previewMode={previewMode}
									hasChapters={hasChapters}
									chapterThumbnailInterval={chapterThumbnailInterval}
									profileId={profile?.id}
									timeLabels={timeLabels}
								/>

								<BehaviorTab
									seekStep={seekStep}
									tvSeekMode={tvSeekMode}
									preferences={preferences}
									canEditPreferences={canEditPreferences}
									hasRecapMarker={hasRecapMarker}
									onOpenEqualizer={onOpenEqualizer}
									onReplayRecap={openFromSettings(replayRecap)}
									onOpenShortcuts={openFromSettings(handleOpenShortcuts)}
									onToggleAutoplay={toggleAutoplay}
									onToggleAutoSkipIntro={toggleAutoSkipIntro}
									shortcutsDisabled={shortcutsDisabled}
									onShortcutsDisabledChange={onShortcutsDisabledChange}
								/>
							</div>
						</Tabs>
					</div>
				</DialogContent>
			</Dialog>

			{!onOpenShortcuts && (
				<PlayerShortcutsDialog
					open={localShortcutsOpen}
					onOpenChange={setLocalShortcutsOpen}
					shortcutsDisabled={shortcutsDisabled}
					onShortcutsDisabledChange={onShortcutsDisabledChange}
				/>
			)}
		</>
	);
}
