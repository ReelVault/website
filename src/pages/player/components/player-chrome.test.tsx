import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Chrome-level accessibility: keyboard focus keeps the controls on screen, and
 * Base UI dialogs (used by the player settings) close on Escape without a trap.
 */

ensureDom();
overwriteGetLocale(() => "en");

function NullComponent() {
	return null;
}

function ChildrenStub({ children }: { children?: ReactNode }) {
	return <>{children}</>;
}

await mock.module("@/plugin-host/player-bridge-state", () => ({
	setPlayerBridgeState: mock(),
	usePlayerBridgeState: () => ({}),
}));
await mock.module("@/plugin-host/slot-host.lazy", () => ({ PluginSlotHost: NullComponent }));
await mock.module("@/pages/player/hooks/use-player-media-session", () => ({ usePlayerMediaSession: mock() }));
await mock.module("@/pages/player/player-context", () => ({
	usePlayerCast: () => ({ isAvailable: false, phase: "idle" }),
	usePlayerActions: () => ({
		videoRef: { current: null },
		userPlayIntentRef: { current: false },
		seek: mock(),
		setUserPlayIntent: mock(),
		setPlaybackRate: mock(),
		setVolume: mock(),
		setMuted: mock(),
	}),
	usePlayerInfo: () => ({ title: "Episode", duration: 120, mediaFileId: "file-1", sessionId: "session-1" }),
	usePlayerNextEpisode: () => ({ currentEpisode: null, nextEpisode: null }),
	usePlayerProgressRanges: () => ({ bufferedRanges: [] }),
	usePlayerStatus: () => ({ isPaused: true }),
	usePlayerVolume: () => ({ playbackRate: 1, volume: 1, isMuted: false }),
	usePlayerTime: () => ({ currentTime: 0 }),
}));

await mock.module("@/pages/player/components/player-footer", () => ({ PlayerFooter: ChildrenStub }));
await mock.module("@/pages/player/components/player-header", () => ({ PlayerHeader: NullComponent }));
await mock.module("@/pages/player/components/player-marker-button", () => ({ PlayerMarkerButton: NullComponent }));
await mock.module("@/pages/player/components/player-feedback-hud", () => ({ PlayerFeedbackHud: NullComponent }));
await mock.module("@/pages/player/components/player-next-episode-overlay", () => ({ PlayerNextEpisodeOverlay: NullComponent }));
await mock.module("@/pages/player/components/player-sleep-timer", () => ({ PlayerSleepTimerController: NullComponent }));
await mock.module("@/pages/player/components/player-state-overlays", () => ({
	PlayerErrorOverlay: NullComponent,
	PlayerLoadingOverlay: NullComponent,
}));
await mock.module("@/pages/player/components/player-subtitle-overlay", () => ({ PlayerSubtitleOverlay: NullComponent }));
await mock.module("@/pages/player/components/player-audio-subtitles-dialog", () => ({ PlayerAudioSubtitlesDialog: NullComponent }));
await mock.module("@/pages/player/components/player-diagnostics", () => ({ PlayerDiagnostics: NullComponent }));
await mock.module("@/pages/player/components/player-episodes-drawer", () => ({ PlayerEpisodesDrawer: NullComponent }));
await mock.module("@/pages/player/components/player-settings-menu", () => ({ PlayerSettingsMenu: NullComponent }));
await mock.module("@/pages/player/components/player-sleep-timer-menu", () => ({ PlayerSleepTimerMenu: NullComponent }));
await mock.module("@/pages/player/components/player-shortcuts-dialog", () => ({ PlayerShortcutsDialog: NullComponent }));
await mock.module("@/pages/player/components/player-equalizer-drawer", () => ({ PlayerEqualizerDrawer: NullComponent }));

const { act, cleanup, render } = await import("@testing-library/react");
const { PlayerChrome } = await import("@/pages/player/components/player-chrome");

afterEach(cleanup);

function source(file: string) {
	return readFileSync(join(process.cwd(), "src/pages/player", file), "utf8");
}

async function chrome() {
	let view!: ReturnType<typeof render>;
	await act(async () => {
		await Promise.resolve();
		view = render(
			<PlayerChrome
				diagnosticsOpen={false}
				controlsVisible={false}
				surface={{ onClick: mock(), onDoubleClick: mock(), onPointerUp: mock() }}
				touchGestures={{ onPointerDown: mock(), onPointerMove: mock(), onPointerUp: mock(), onPointerCancel: mock() }}
				keepControlsVisible={mock()}
				shortcutsOpen={false}
				onShortcutsOpenChange={mock()}
				shortcutsDisabled={false}
				onShortcutsDisabledChange={mock()}
			/>,
		);
	});

	return view;
}

describe("player chrome focus", () => {
	test("focus inside the chrome keeps an otherwise hidden control bar visible", async () => {
		const view = await chrome();
		const bar = view.container.querySelector("[data-player-chrome]");
		expect(bar?.className).toContain("opacity-0");

		const control = view.container.querySelector("button");
		expect(control).not.toBeNull();
		act(() => control?.focus());

		expect(document.activeElement).toBe(control);
		expect(bar?.className).toContain("opacity-100");
		expect(bar?.className).not.toContain("opacity-0");

		// Moving focus out of the player lets the control bar hide again.
		const outside = document.createElement("button");
		document.body.appendChild(outside);
		act(() => outside.focus());
		expect(bar?.className).toContain("opacity-0");
		outside.remove();
	});

	test("focus does not get pulled off a control when the chrome hides", async () => {
		const view = await chrome();
		const control = view.container.querySelector("button");
		act(() => control?.focus());
		await act(async () => {
			await Promise.resolve();
			view.rerender(
				<PlayerChrome
					diagnosticsOpen={false}
					controlsVisible={false}
					surface={{ onClick: mock(), onDoubleClick: mock(), onPointerUp: mock() }}
					touchGestures={{ onPointerDown: mock(), onPointerMove: mock(), onPointerUp: mock(), onPointerCancel: mock() }}
					keepControlsVisible={mock()}
					shortcutsOpen={false}
					onShortcutsOpenChange={mock()}
					shortcutsDisabled={false}
					onShortcutsDisabledChange={mock()}
				/>,
			);
		});

		expect(document.activeElement).toBe(control);
	});
});

describe("player menus", () => {
	test("menus delegate dismissal to the Escape-aware Base UI primitives", () => {
		const settings = source("components/player-settings-menu.tsx");
		expect(settings).toContain("<Dialog");
		expect(settings).toContain("DialogContent");
		expect(settings).toContain("TabsList");

		const tracks = source("components/player-audio-subtitles-dialog.tsx");
		expect(tracks).toContain("DialogTrigger");
		expect(tracks).toContain("DialogContent");

		// The global shortcuts must not swallow Escape before the topmost menu sees it.
		const shortcuts = source("hooks/use-player-shortcuts.ts");
		expect(shortcuts).not.toContain('case "Escape"');
	});
});

afterAll(async () => {
	// Let React's pending scheduler work finish before the DOM globals go away.
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 50);
	});
	unregisterDom();
});
