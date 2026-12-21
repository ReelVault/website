import { cn } from "cn";
import { Keyboard } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { m } from "@/paraglide/messages";

import { useSeekStep } from "../hooks/use-player-local-preferences";
import type { SeekStep } from "../utils/player-preferences.storage";

// Touch gestures — no keyboard shortcuts, but they must be discoverable
// in the same place as the shortcuts.
const TOUCH_GESTURES = [
	{
		get key() {
			return m.player_gesture_double_tap();
		},
	},
	{
		get key() {
			return m.player_gesture_long_press();
		},
	},
	{
		get key() {
			return m.player_gesture_edge_swipe();
		},
	},
];

function shortcuts(seekStep: SeekStep): Array<{ key: string; description: string }> {
	return [
		{
			get key() {
				return m.player_shortcut_space_k();
			},
			get description() {
				return m.player_play_pause();
			},
		},
		{
			key: "F",
			get description() {
				return m.player_toggle_fullscreen();
			},
		},
		{
			key: "M",
			get description() {
				return m.player_mute_unmute();
			},
		},
		{
			key: m.player_shortcut_arrow_jl(),
			description: m.player_seek_step_description({ seconds: seekStep }),
		},
		{
			key: ", / .",
			description: m.player_shortcut_frame_step(),
		},
		{
			key: "↑ / ↓",
			get description() {
				return m.player_volume_step_hint();
			},
		},
		{
			key: "< / >",
			get description() {
				return m.player_speed_step_hint();
			},
		},
		{
			key: "0 – 9",
			get description() {
				return m.player_jump_to_percent();
			},
		},
		{
			key: "Home / End",
			get description() {
				return m.player_start_end();
			},
		},
		{
			key: "C",
			get description() {
				return m.player_toggle_subtitles();
			},
		},
		{
			key: "G / H",
			get description() {
				return m.player_subtitle_offset_100ms();
			},
		},
		{
			key: "N",
			get description() {
				return m.player_go_to_next_episode();
			},
		},
		{
			key: "P",
			get description() {
				return m.player_toggle_pip();
			},
		},
		{
			key: "D / I",
			get description() {
				return m.player_toggle_stream_stats();
			},
		},
		{
			key: "?",
			get description() {
				return m.player_show_shortcut_list();
			},
		},
	];
}

export function PlayerShortcutsDialog({
	open,
	onOpenChange,
	shortcutsDisabled = false,
	onShortcutsDisabledChange,
}: {
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	shortcutsDisabled?: boolean;
	onShortcutsDisabledChange?: (disabled: boolean) => void;
}) {
	const seekStep = useSeekStep();
	const shortcutList = shortcuts(seekStep);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent size="md">
				<DialogHeader>
					<div className="flex items-center justify-between gap-4">
						<DialogTitle className="flex items-center">
							<Keyboard className="text-primary size-5" />
							{m.player_shortcuts()}
						</DialogTitle>
						{onShortcutsDisabledChange && (
							<div className="flex items-center gap-2 pr-6">
								<span className="text-muted-foreground text-xs">
									{shortcutsDisabled ? m.player_shortcuts_disabled() : m.player_shortcuts_enabled()}
								</span>
								<Switch
									aria-label={m.player_toggle_shortcuts()}
									checked={!shortcutsDisabled}
									onCheckedChange={(checked) => onShortcutsDisabledChange(!checked)}
								/>
							</div>
						)}
					</div>
					<DialogDescription>{shortcutsDisabled ? m.player_shortcuts_disabled_notice() : m.player_all_shortcuts_hint()}</DialogDescription>
				</DialogHeader>

				<div className={cn("grid gap-2.5 py-4", shortcutsDisabled && "pointer-events-none opacity-50")}>
					{shortcutList.map(({ key, description }) => (
						<div
							key={key}
							className="border-border/50 bg-background/50 flex items-center justify-between gap-4 rounded-lg border px-3 py-2 text-sm"
						>
							<span className="text-muted-foreground">{description}</span>
							<kbd className="border-border bg-card text-foreground rounded-md border px-2 py-1 font-mono text-[0.6875rem] shadow-xs">
								{key}
							</kbd>
						</div>
					))}

					{/* Gesty dotykowe (mobile) */}
					<div className="border-border/50 mt-2 border-t pt-3">
						<p className="text-muted-foreground mb-2 text-xs font-semibold tracking-wider uppercase">{m.player_touch_gestures_heading()}</p>
						<div className="grid gap-2">
							{TOUCH_GESTURES.map(({ key }) => (
								<div key={key} className="border-border/50 bg-background/50 flex items-center rounded-lg border px-3 py-2 text-sm">
									{key}
								</div>
							))}
						</div>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
