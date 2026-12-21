import { afterAll, describe, expect, mock, test } from "bun:test";

import type { SessionQueueResponse } from "@reelvault/sdk/common";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The media element requests credentials so native Safari HLS can send the session cookie cross-origin. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

await mock.module("@tanstack/react-router", () => ({
	useSearch: () => ({}),
}));

await mock.module("@/client/hooks/use-playback-session", () => ({
	getPlaybackPlaylistUrl: () => "https://example.test/session-1/playlist.m3u8",
}));

await mock.module("@/plugin-host/player-bridge-state", () => ({
	usePlayerBridgeState: () => ({}),
}));

await mock.module("@/plugin-host/slot-host.lazy", () => ({
	PluginSlotHost: () => null,
}));

await mock.module("@/pages/player/components/player-chrome", () => ({
	PlayerChrome: () => null,
}));

await mock.module("@/pages/player/components/player-cast-overlay", () => ({
	PlayerCastOverlay: () => null,
}));

await mock.module("@/pages/player/hooks/use-app-player-sections.hook", () => ({
	useControlsVisibility: () => ({
		forceHide: () => undefined,
		effectiveControlsVisible: true,
		showControls: () => undefined,
		hideControls: () => undefined,
		keepControlsVisible: () => undefined,
		handleSurfaceMouseMove: () => undefined,
	}),
	useForceHideControls: () => undefined,
	useHlsMediaInitialization: () => undefined,
	useHlsModuleLoader: () => null,
	useNativeVideoEvents: () => undefined,
	usePortalContainer: () => [null, () => undefined],
	useSurfaceGestures: () => ({
		surface: { onClick: () => undefined, onDoubleClick: () => undefined, onPointerUp: () => undefined },
		touchGestures: {
			onPointerDown: () => undefined,
			onPointerMove: () => undefined,
			onPointerUp: () => undefined,
			onPointerCancel: () => undefined,
		},
	}),
}));

await mock.module("@/pages/player/hooks/use-audio-delay.hook", () => ({
	useAudioDelayApplication: () => undefined,
}));

await mock.module("@/pages/player/hooks/use-caption-track", () => ({
	useCaptionTrack: () => undefined,
}));

await mock.module("@/pages/player/hooks/use-player-command-bridge", () => ({
	usePlayerCommandBridge: () => undefined,
}));

await mock.module("@/pages/player/hooks/use-player-local-preferences", () => ({
	useAspectMode: () => "fit",
	useAudioDelay: () => 0,
	useSeekStep: () => 15,
	useTvSeekMode: () => 30,
}));

await mock.module("@/pages/player/hooks/use-player-shortcuts", () => ({
	usePlayerShortcuts: () => undefined,
}));

await mock.module("@/pages/player/player-context", () => ({
	PlayerProvider: ({ children }: { children: React.ReactNode }) => children,
	usePlayerActions: () => ({ videoRef: { current: null }, userPlayIntentRef: { current: true } }),
	usePlayerCast: () => ({ phase: "idle" }),
	usePlayerDiagnosticsToggle: () => ({ isOpen: false, toggle: () => undefined, close: () => undefined }),
	usePlayerInfo: () => ({
		sessionId: "session-1",
		playbackConfigKey: "session-1:op-1",
		playlistRevision: 0,
		duration: 120,
		episodeId: null,
		metadataId: "meta-1",
		title: "Test Film",
	}),
	usePlayerNextEpisode: () => ({ nextEpisode: null, playNextEpisode: () => undefined }),
	usePlayerSettings: () => ({ maxBitrate: undefined, onQualityChange: () => undefined, onAudioStreamChange: () => undefined }),
	usePlayerPaused: () => true,
	usePlayerStatus: () => ({ isPaused: true }),
	usePlayerSubtitles: () => ({
		subtitles: [],
		subtitleContent: undefined,
		selectedSubtitle: undefined,
		selectedSubtitleId: undefined,
		subtitleOffset: 0,
		adjustSubtitleOffset: () => undefined,
		setSubtitleOffset: () => undefined,
		setSelectedSubtitleId: () => undefined,
	}),
	usePlayerVolume: () => ({ volume: 1, isMuted: false }),
}));

const { AppPlayer } = await import("@/pages/player/app-player");

afterAll(() => {
	cleanup();
	mock.restore();
	unregisterDom();
});

describe("player media element", () => {
	test("sends credentials on video requests so native HLS keeps the session cookie cross-origin", () => {
		const view = render(
			<AppPlayer
				mediaFileId="file-1"
				mediaFile={{ metadataId: "meta-1", duration: 120, episodeId: null, audioStreams: [], videoStreams: [] }}
				session={{ sessionId: "session-1" } as unknown as SessionQueueResponse}
				onSessionExpired={() => Promise.resolve()}
				settings={{}}
				settingsActions={{ onQualityChange: () => undefined, onAudioStreamChange: () => undefined }}
				pendingChange={null}
				title="Test Film"
				profileId="profile-1"
				profilePreferences={undefined}
			/>,
		);

		const video = view.container.querySelector("video");
		expect(video).not.toBeNull();
		expect(video?.getAttribute("crossorigin")).toBe("use-credentials");
	});

	test("names the video and caption track, and renders inside the main landmark", () => {
		const view = render(
			<AppPlayer
				mediaFileId="file-1"
				mediaFile={{ metadataId: "meta-1", duration: 120, episodeId: null, audioStreams: [], videoStreams: [] }}
				session={{ sessionId: "session-1" } as unknown as SessionQueueResponse}
				onSessionExpired={() => Promise.resolve()}
				settings={{}}
				settingsActions={{ onQualityChange: () => undefined, onAudioStreamChange: () => undefined }}
				pendingChange={null}
				title="Test Film"
				profileId="profile-1"
				profilePreferences={undefined}
			/>,
		);

		const video = view.container.querySelector("video");
		expect(video?.getAttribute("aria-label")).toBe("Video player: Test Film");
		expect(video?.querySelector("track")?.getAttribute("label")).toBe("Subtitles");
		expect(view.container.querySelector("main#main-content")).not.toBeNull();
		expect(view.container.querySelector("main")?.className).toContain("h-dvh");
	});
});
