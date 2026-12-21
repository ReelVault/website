import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The copy-JSON button keeps its accessible name when its label collapses on narrow screens, and the
 * client frame counts render in the app locale (grouped thousands, locale decimal separator).
 */

ensureDom();

let locale: "en" | "pl" = "en";
overwriteGetLocale(() => locale);

const GROUPED_DROPPED_FRAMES = /12\s345/;

const fakeVideo = {
	currentTime: 0,
	buffered: { length: 0, start: () => 0, end: () => 0 },
	videoWidth: 1920,
	videoHeight: 1080,
	getVideoPlaybackQuality: () => ({ totalVideoFrames: 1_234_567, droppedVideoFrames: 12_345, corruptedVideoFrames: 0 }),
};

// Stable identities: the metrics effect depends on the ref objects, so fresh
// ones per render would re-run it endlessly once setState fires.
const videoRef = { current: fakeVideo };
const hlsRef = { current: { bandwidthEstimate: 12_500_000 } };

await mock.module("@/pages/player/player-context", () => ({
	usePlayerActions: () => ({ videoRef, hlsRef }),
	usePlayerDiagnosticsData: () => ({
		diagnostics: {
			source: {
				container: "mkv",
				sizeBytes: 1,
				duration: 1,
				bitrateKbps: 1000,
				videoCodec: null,
				videoProfile: null,
				width: null,
				height: null,
				frameRate: null,
				pixelFormat: null,
				audioStreamIndex: null,
				audioCodec: null,
				audioChannels: null,
				audioChannelLayout: null,
				audioLanguage: null,
				audioTitle: null,
			},
			session: {
				mode: "direct-stream",
				videoTranscode: false,
				audioTranscode: false,
				videoEncoder: "libx264",
				audioEncoder: "aac",
				targetVideoBitrateKbps: null,
				hwaccel: "none",
				tonemapped: false,
				reasons: { video: { code: "x" }, audio: { code: "y" } },
				startTime: 0,
				processId: null,
				processExitCode: null,
			},
			buffer: null,
		},
		isPending: false,
		isError: false,
		session: { mode: "direct-stream", sessionId: "session-1" },
	}),
	usePlayerDiagnosticsToggle: () => ({ isOpen: true, toggle: mock(), close: mock() }),
}));

const { cleanup, render } = await import("@testing-library/react");
const { PlayerDiagnostics } = await import("@/pages/player/components/player-diagnostics");

afterEach(() => {
	cleanup();
	locale = "en";
});

afterAll(() => {
	unregisterDom();
});

describe("player diagnostics copy button", () => {
	test("carries its accessible name from the aria-label, not the collapsible span", () => {
		const view = render(<PlayerDiagnostics />);

		const button = view.getByRole("button", { name: "Copy JSON" });
		expect(button.getAttribute("aria-label")).toBe("Copy JSON");
	});
});

describe("player diagnostics frame counts", () => {
	test("dropped frames, their percent and the bandwidth use the app locale", () => {
		locale = "pl";
		const view = render(<PlayerDiagnostics />);

		const text = view.container.textContent;
		// Grouped thousands in pl-PL instead of the raw digits, and a locale decimal comma for the percent.
		expect(text).toMatch(GROUPED_DROPPED_FRAMES);
		expect(text).not.toContain("12345");
		expect(text).toContain("1,00%");
		expect(text).not.toContain("1.00");
		expect(text).toContain("12,5");
	});
});
