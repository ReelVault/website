import { useNavigate, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { Check, Keyboard, Layers, Settings, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useMediaFilesByEpisode, useMediaFilesByMetadata } from "@/client/hooks/use-media";
import { useProfilePreferences } from "@/client/hooks/use-profiles";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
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
import { usePlayerActions, usePlayerInfo, usePlayerSettings, usePlayerVolume } from "../player-context";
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
import { PLAYBACK_SPEED_STEPS } from "../utils/player-speed";
import { TIME_LABEL_SLOTS, type TimeLabelSlot } from "../utils/player-time-labels";
import { getVersionLabel } from "../utils/player-utils";
import { AudioDelayControl } from "./player-audio-delay-control";
import { PlayerControlButton } from "./player-control-button";
import { PlayerShortcutsDialog } from "./player-shortcuts-dialog";
import { SubtitleDelayControl } from "./player-subtitle-delay-control";

const SEEK_STEP_OPTIONS = [15, 30] as const;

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

/** A switch row for the mobile settings sheet; the check mark shows the stored state. */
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
			className="hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors disabled:pointer-events-none disabled:opacity-50"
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

export function PlayerSettingsMenu({
	onOpenShortcuts,
	onOpenEqualizer,
	shortcutsDisabled = false,
	onShortcutsDisabledChange,
}: {
	onOpenShortcuts?: () => void;
	onOpenEqualizer?: () => void;
	shortcutsDisabled?: boolean;
	onShortcutsDisabledChange?: (disabled: boolean) => void;
} = {}) {
	const navigate = useNavigate();
	const [localShortcutsOpen, setLocalShortcutsOpen] = useState(false);
	const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
	// File-version queries only while the menu is open (desktop dropdown or mobile sheet).
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const handleOpenShortcuts = onOpenShortcuts ?? (() => setLocalShortcutsOpen(true));
	const isMobile = useIsMobile();
	const info = usePlayerInfo();
	const { maxBitrate, onQualityChange } = usePlayerSettings();
	const { playbackRate } = usePlayerVolume();
	const actions = usePlayerActions();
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

	const { data: episodeFiles = [] } = useMediaFilesByEpisode(info.episodeId, { enabled: isMenuOpen });
	const { data: metadataFiles = [] } = useMediaFilesByMetadata(!info.episodeId ? info.metadataId : null, { enabled: isMenuOpen });
	const availableVersions = info.episodeId ? episodeFiles : metadataFiles;

	const activeQualityLabel = QUALITY_OPTIONS.find((option) => option.bitrate === maxBitrate)?.label ?? m.player_quality_auto();

	// A version switch inside a collection stays in that collection's context.
	const { collection, collectionId } = useSearch({ from: "/player/$id" });
	const selectVersion = (newId: string) => {
		if (newId && newId !== info.mediaFileId) {
			const search = collection ? { collection: true, ...(collectionId ? { collectionId } : {}) } : {};
			detach(() => navigate({ to: "/player/$id", params: { id: newId }, search }));
		}
	};

	const selectQuality = (value: string) => {
		onQualityChange(value === "auto" ? undefined : Number(value));
	};

	// -------------------------------------------------------------------
	// Mobile settings sheet — same options as the dropdown, as rows.
	// -------------------------------------------------------------------
	const mobileSheet = (
		<Sheet
			open={mobileSheetOpen}
			onOpenChange={(open) => {
				setMobileSheetOpen(open);
				setIsMenuOpen(open);
			}}
		>
			<SheetContent side="bottom" className="max-h-[85svh] overflow-y-auto">
				<SheetHeader>
					<SheetTitle>{m.player_settings_heading()}</SheetTitle>
					<SheetDescription>{m.player_quality_menu_description()}</SheetDescription>
				</SheetHeader>
				<div className="flex flex-col gap-5 overflow-y-auto px-1 pb-6">
					{availableVersions.length > 1 && (
						<section className="flex flex-col gap-1">
							<p className="text-muted-foreground flex items-center gap-1.5 px-1 text-xs font-bold tracking-wider uppercase">
								<Layers className="text-primary size-3.5" />
								{m.player_version_named({ count: availableVersions.length })}
							</p>
							{availableVersions.map((file, idx) => {
								const label = getVersionLabel(file.edition, file.qualityTag, idx);
								const meta = [file.qualityTag, file.source].filter(Boolean).join(" • ");
								const isSelected = file.id === info.mediaFileId;

								return (
									<button
										key={file.id}
										type="button"
										onClick={() => selectVersion(file.id)}
										className={cn(
											"hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors",
											isSelected && "bg-primary/10",
										)}
									>
										<span className="flex flex-col gap-0.5">
											<span className="flex items-center gap-1.5 text-sm font-medium">
												{label}
												{file.isDefault && <span className="text-primary text-[10px]">{m.web_default()}</span>}
											</span>
											{meta && <span className="text-muted-foreground text-xs">{meta}</span>}
										</span>
										{isSelected && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
									</button>
								);
							})}
						</section>
					)}

					<section className="flex flex-col gap-1">
						<p className="text-muted-foreground px-1 text-xs font-bold tracking-wider uppercase">
							{m.player_quality_label({ activeQualityLabel })}
						</p>
						{QUALITY_OPTIONS.map((option) => {
							const isSelected = (maxBitrate ? String(maxBitrate) : "auto") === option.value;

							return (
								<button
									key={option.value}
									type="button"
									onClick={() => selectQuality(option.value)}
									className={cn(
										"hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors",
										isSelected && "bg-primary/10",
									)}
								>
									{option.label}
									{isSelected && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
								</button>
							);
						})}
					</section>

					<section className="flex flex-col gap-2">
						<p className="text-muted-foreground px-1 text-xs font-bold tracking-wider uppercase">
							{m.player_speed_playback_playbackrate({ playbackRate })}
						</p>
						<SpeedSlider playbackRate={playbackRate} onRateChange={(rate) => actions.setPlaybackRate(rate)} className="mx-1" />
					</section>

					<section className="flex flex-col gap-2">
						<p className="text-muted-foreground px-1 text-xs font-bold tracking-wider uppercase">{m.player_audio_delay_heading()}</p>
						<AudioDelayControl value={audioDelay} onChange={setAudioDelay} className="mx-1" />
					</section>

					<section className="flex flex-col gap-2">
						<p className="text-muted-foreground px-1 text-xs font-bold tracking-wider uppercase">{m.player_subtitle_delay_heading()}</p>
						<SubtitleDelayControl mediaFileId={info.mediaFileId} metadataId={info.metadataId} className="mx-1" />
					</section>

					<section className="flex flex-col gap-1">
						<p className="text-muted-foreground px-1 text-xs font-bold tracking-wider uppercase">{m.player_seek_step_heading()}</p>
						{SEEK_STEP_OPTIONS.map((step) => (
							<button
								key={step}
								type="button"
								aria-pressed={seekStep === step}
								onClick={() => storeSeekStep(step)}
								className={cn(
									"hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors",
									seekStep === step && "bg-primary/10",
								)}
							>
								{m.player_seek_step_description({ seconds: step })}
								{seekStep === step && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
							</button>
						))}
						<p className="text-muted-foreground px-1 text-xs">{m.player_frame_step_hint()}</p>
					</section>

					<section className="flex flex-col gap-1">
						<p className="text-muted-foreground px-1 text-xs font-bold tracking-wider uppercase">{m.player_aspect_heading()}</p>
						{ASPECT_OPTIONS.map((option) => (
							<button
								key={option.value}
								type="button"
								aria-pressed={aspectMode === option.value}
								onClick={() => storeAspectMode(option.value)}
								className={cn(
									"hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors",
									aspectMode === option.value && "bg-primary/10",
								)}
							>
								{option.label}
								{aspectMode === option.value && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
							</button>
						))}
					</section>

					{hasChapters && (
						<section className="flex flex-col gap-1">
							<p className="text-muted-foreground px-1 text-xs font-bold tracking-wider uppercase">
								{m.player_chapter_thumbnails_heading()}
							</p>
							{CHAPTER_THUMBNAIL_INTERVAL_OPTIONS.map((option) => (
								<button
									key={option}
									type="button"
									aria-pressed={chapterThumbnailInterval === option}
									onClick={() => storeChapterThumbnailInterval(option, profile?.id)}
									className={cn(
										"hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors",
										chapterThumbnailInterval === option && "bg-primary/10",
									)}
								>
									{chapterThumbnailLabel(option)}
									{chapterThumbnailInterval === option && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
								</button>
							))}
							<p className="text-muted-foreground px-1 text-xs">{m.player_chapter_thumbnails_hint()}</p>
						</section>
					)}

					<section className="flex flex-col gap-1">
						<p className="text-muted-foreground px-1 text-xs font-bold tracking-wider uppercase">{m.player_preview_mode_heading()}</p>
						{PREVIEW_MODES.map((mode) => (
							<button
								key={mode}
								type="button"
								aria-pressed={previewMode === mode}
								onClick={() => storePreviewMode(mode)}
								className={cn(
									"hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors",
									previewMode === mode && "bg-primary/10",
								)}
							>
								{previewModeLabel(mode)}
								{previewMode === mode && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
							</button>
						))}
					</section>

					<section className="flex flex-col gap-1">
						<p className="text-muted-foreground px-1 text-xs font-bold tracking-wider uppercase">{m.player_tv_seek_heading()}</p>
						{TV_SEEK_MODES.map((mode) => (
							<button
								key={String(mode)}
								type="button"
								aria-pressed={tvSeekMode === mode}
								onClick={() => storeTvSeekMode(mode)}
								className={cn(
									"hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors",
									tvSeekMode === mode && "bg-primary/10",
								)}
							>
								{tvSeekModeLabel(mode)}
								{tvSeekMode === mode && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
							</button>
						))}
						<p className="text-muted-foreground px-1 text-xs">{m.player_tv_seek_hint()}</p>
					</section>

					<section className="flex flex-col gap-1">
						<p className="text-muted-foreground px-1 text-xs font-bold tracking-wider uppercase">{m.player_time_labels_heading()}</p>
						{TIME_LABEL_SLOTS.map((slot) => (
							<PreferenceRow
								key={slot}
								label={timeLabelSlotLabel(slot)}
								checked={timeLabels[slot]}
								disabled={false}
								onToggle={() => storeTimeLabels({ ...timeLabels, [slot]: !timeLabels[slot] })}
							/>
						))}
					</section>

					<section className="flex flex-col gap-1">
						<PreferenceRow
							label={m.admin_users_autoplay_next()}
							checked={preferences?.autoplay ?? false}
							disabled={!canEditPreferences}
							onToggle={toggleAutoplay}
						/>
						<PreferenceRow
							label={m.user_auto_skip_intro_label()}
							checked={preferences?.autoSkipIntro ?? false}
							disabled={!canEditPreferences}
							onToggle={toggleAutoSkipIntro}
						/>
					</section>

					{onOpenEqualizer && (
						<section className="flex flex-col gap-1">
							<button
								type="button"
								onClick={onOpenEqualizer}
								className="hover:bg-accent flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors"
							>
								<SlidersHorizontal className="text-muted-foreground size-4" />
								{m.player_audio_equalizer()}
							</button>
						</section>
					)}

					<section className="flex flex-col gap-1">
						<button
							type="button"
							onClick={() => onShortcutsDisabledChange?.(!shortcutsDisabled)}
							className="hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors"
						>
							<span className="flex items-center gap-2.5">
								<Keyboard className="text-muted-foreground size-4" />
								{m.player_shortcuts_enabled_status()}
							</span>
							{!shortcutsDisabled && <Check className="text-primary size-4 shrink-0" aria-hidden="true" />}
						</button>
						<button
							type="button"
							onClick={handleOpenShortcuts}
							className="hover:bg-accent flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors"
						>
							<Keyboard className="text-muted-foreground size-4" />
							{m.player_list_shortcut_key()}
						</button>
					</section>
				</div>
			</SheetContent>
		</Sheet>
	);

	const mobileTrigger = (
		<PlayerControlButton
			description={m.player_settings_word()}
			render={<button type="button" aria-label={m.player_settings_heading()} onClick={() => setMobileSheetOpen(true)} />}
		>
			<Settings className="size-5" aria-hidden="true" />
		</PlayerControlButton>
	);

	return (
		<>
			{isMobile ? (
				mobileTrigger
			) : (
				<DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
					<PlayerControlButton
						description={m.player_settings_word()}
						render={<DropdownMenuTrigger aria-label={m.player_settings_heading()} />}
					>
						<Settings className="size-5" aria-hidden="true" />
					</PlayerControlButton>
					<DropdownMenuContent side="top" align="end" className="w-72">
						{availableVersions.length > 1 && (
							<>
								<DropdownMenuRadioGroup value={info.mediaFileId} onValueChange={(newId) => selectVersion(String(newId))}>
									<DropdownMenuLabel className="flex items-center">
										<Layers className="text-primary size-3.5" />
										<span>{m.player_version_named({ count: availableVersions.length })}</span>
									</DropdownMenuLabel>
									{availableVersions.map((file, idx) => {
										const label = getVersionLabel(file.edition, file.qualityTag, idx);
										const meta = [file.qualityTag, file.source].filter(Boolean).join(" • ");

										return (
											<DropdownMenuRadioItem key={file.id} value={file.id} className="cursor-pointer">
												<div className="flex flex-col gap-0.5">
													<div className="flex items-center gap-1.5 text-sm font-medium">
														<span>{label}</span>
														{file.isDefault && <span className="text-primary text-[10px]">{m.web_default()}</span>}
													</div>
													{meta && <span className="text-muted-foreground text-xs">{meta}</span>}
												</div>
											</DropdownMenuRadioItem>
										);
									})}
								</DropdownMenuRadioGroup>
								<DropdownMenuSeparator />
							</>
						)}

						<DropdownMenuRadioGroup value={maxBitrate ? String(maxBitrate) : "auto"} onValueChange={selectQuality}>
							<DropdownMenuLabel>{m.player_quality_label({ activeQualityLabel })}</DropdownMenuLabel>
							{QUALITY_OPTIONS.map((option) => (
								<DropdownMenuRadioItem key={option.value} value={option.value}>
									{option.label}
								</DropdownMenuRadioItem>
							))}
						</DropdownMenuRadioGroup>

						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuLabel>{m.player_speed_playback_playbackrate({ playbackRate })}</DropdownMenuLabel>
							<div className="px-2 pt-1 pb-2">
								<SpeedSlider playbackRate={playbackRate} onRateChange={(rate) => actions.setPlaybackRate(rate)} className="w-full" />
							</div>
						</DropdownMenuGroup>

						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuLabel>{m.player_audio_delay_heading()}</DropdownMenuLabel>
							<div className="px-2 pt-1 pb-2">
								<AudioDelayControl value={audioDelay} onChange={setAudioDelay} className="w-full" />
							</div>
						</DropdownMenuGroup>

						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuLabel>{m.player_subtitle_delay_heading()}</DropdownMenuLabel>
							<div className="px-2 pt-1 pb-2">
								<SubtitleDelayControl mediaFileId={info.mediaFileId} metadataId={info.metadataId} className="w-full" />
							</div>
						</DropdownMenuGroup>

						<DropdownMenuSeparator />
						<DropdownMenuRadioGroup value={String(seekStep)} onValueChange={(value) => storeSeekStep(value === "30" ? 30 : 15)}>
							<DropdownMenuLabel>{m.player_seek_step_heading()}</DropdownMenuLabel>
							{SEEK_STEP_OPTIONS.map((step) => (
								<DropdownMenuRadioItem key={step} value={String(step)} className="cursor-pointer">
									{m.player_seek_step_description({ seconds: step })}
								</DropdownMenuRadioItem>
							))}
						</DropdownMenuRadioGroup>
						<DropdownMenuGroup>
							<p className="text-muted-foreground px-2 text-xs">{m.player_frame_step_hint()}</p>
						</DropdownMenuGroup>

						<DropdownMenuSeparator />
						<DropdownMenuRadioGroup
							value={aspectMode}
							onValueChange={(value) => {
								const option = ASPECT_OPTIONS.find((candidate) => candidate.value === value);
								if (option) storeAspectMode(option.value);
							}}
						>
							<DropdownMenuLabel>{m.player_aspect_heading()}</DropdownMenuLabel>
							{ASPECT_OPTIONS.map((option) => (
								<DropdownMenuRadioItem key={option.value} value={option.value} className="cursor-pointer">
									{option.label}
								</DropdownMenuRadioItem>
							))}
						</DropdownMenuRadioGroup>

						{hasChapters && (
							<>
								<DropdownMenuSeparator />
								<DropdownMenuRadioGroup
									value={String(chapterThumbnailInterval)}
									onValueChange={(value) => {
										const option = CHAPTER_THUMBNAIL_INTERVAL_OPTIONS.find((candidate) => String(candidate) === value);
										if (option !== undefined) storeChapterThumbnailInterval(option, profile?.id);
									}}
								>
									<DropdownMenuLabel>{m.player_chapter_thumbnails_heading()}</DropdownMenuLabel>
									{CHAPTER_THUMBNAIL_INTERVAL_OPTIONS.map((option) => (
										<DropdownMenuRadioItem key={option} value={String(option)} className="cursor-pointer">
											{chapterThumbnailLabel(option)}
										</DropdownMenuRadioItem>
									))}
								</DropdownMenuRadioGroup>
								<DropdownMenuGroup>
									<p className="text-muted-foreground px-2 text-xs">{m.player_chapter_thumbnails_hint()}</p>
								</DropdownMenuGroup>
							</>
						)}

						<DropdownMenuSeparator />
						<DropdownMenuRadioGroup
							value={previewMode}
							onValueChange={(value) => {
								const mode = PREVIEW_MODES.find((candidate) => candidate === value);
								if (mode) storePreviewMode(mode);
							}}
						>
							<DropdownMenuLabel>{m.player_preview_mode_heading()}</DropdownMenuLabel>
							{PREVIEW_MODES.map((mode) => (
								<DropdownMenuRadioItem key={mode} value={mode} className="cursor-pointer">
									{previewModeLabel(mode)}
								</DropdownMenuRadioItem>
							))}
						</DropdownMenuRadioGroup>

						<DropdownMenuSeparator />
						<DropdownMenuRadioGroup
							value={String(tvSeekMode)}
							onValueChange={(value) => {
								const mode = TV_SEEK_MODES.find((candidate) => String(candidate) === value);
								if (mode !== undefined) storeTvSeekMode(mode);
							}}
						>
							<DropdownMenuLabel>{m.player_tv_seek_heading()}</DropdownMenuLabel>
							{TV_SEEK_MODES.map((mode) => (
								<DropdownMenuRadioItem key={String(mode)} value={String(mode)} className="cursor-pointer">
									{tvSeekModeLabel(mode)}
								</DropdownMenuRadioItem>
							))}
						</DropdownMenuRadioGroup>
						<DropdownMenuGroup>
							<p className="text-muted-foreground px-2 text-xs">{m.player_tv_seek_hint()}</p>
						</DropdownMenuGroup>

						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuLabel>{m.player_time_labels_heading()}</DropdownMenuLabel>
							{TIME_LABEL_SLOTS.map((slot) => (
								<DropdownMenuCheckboxItem
									key={slot}
									checked={timeLabels[slot]}
									onCheckedChange={() => storeTimeLabels({ ...timeLabels, [slot]: !timeLabels[slot] })}
									className="cursor-pointer"
								>
									<span>{timeLabelSlotLabel(slot)}</span>
								</DropdownMenuCheckboxItem>
							))}
						</DropdownMenuGroup>

						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuCheckboxItem
								checked={preferences?.autoplay ?? false}
								disabled={!canEditPreferences}
								onCheckedChange={toggleAutoplay}
								className="cursor-pointer"
							>
								<span>{m.admin_users_autoplay_next()}</span>
							</DropdownMenuCheckboxItem>
							<DropdownMenuCheckboxItem
								checked={preferences?.autoSkipIntro ?? false}
								disabled={!canEditPreferences}
								onCheckedChange={toggleAutoSkipIntro}
								className="cursor-pointer"
							>
								<span>{m.user_auto_skip_intro_label()}</span>
							</DropdownMenuCheckboxItem>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							{onOpenEqualizer && (
								<DropdownMenuItem onClick={onOpenEqualizer} className="cursor-pointer">
									<SlidersHorizontal className="text-muted-foreground size-4" />
									<span>{m.player_audio_equalizer()}</span>
								</DropdownMenuItem>
							)}
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuCheckboxItem
								checked={!shortcutsDisabled}
								onCheckedChange={(checked) => onShortcutsDisabledChange?.(!checked)}
								className="cursor-pointer"
							>
								<Keyboard className="text-muted-foreground size-4" />
								<span>{m.player_shortcuts_enabled_status()}</span>
							</DropdownMenuCheckboxItem>
							<DropdownMenuItem onClick={handleOpenShortcuts} className="cursor-pointer">
								<Keyboard className="text-muted-foreground size-4" />
								<span>{m.player_list_shortcut_key()}</span>
							</DropdownMenuItem>
						</DropdownMenuGroup>
					</DropdownMenuContent>
				</DropdownMenu>
			)}

			{isMobile && mobileSheet}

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
