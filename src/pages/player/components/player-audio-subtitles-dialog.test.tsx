import { afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * Selected audio/subtitle tracks expose their state to assistive technology,
 * and an unsupported bitmap track announces why it cannot be selected.
 */

ensureDom();
overwriteGetLocale(() => "en");

const onAudioStreamChange = mock();
const setSelectedSubtitleId = mock();
let subtitlesLoading = false;

const audioStreams = [
	{ index: 0, language: "en", title: "Main", codecName: "aac", channels: 2, channelLayout: "stereo" },
	{ index: 1, language: "pl", title: "Lektor", codecName: "ac3", channels: 6, channelLayout: "5.1" },
];
let subtitles = [
	{ id: "sub-srt", language: "en", format: "srt", type: "embedded" },
	{ id: "sub-pgs", language: "pl", format: "hdmv_pgs_subtitle", type: "embedded" },
];

function NullComponent() {
	return null;
}

await mock.module("@/pages/player/player-context", () => ({
	usePlayerSettings: () => ({
		audioStreams,
		selectedAudioStream: audioStreams[0],
		onAudioStreamChange,
		onQualityChange: mock(),
	}),
	usePlayerSubtitles: () => ({
		subtitles,
		isSubtitlesLoading: subtitlesLoading,
		preferredSubtitleLanguages: [],
		selectedSubtitleId: "sub-srt",
		setSelectedSubtitleId,
		subtitleSize: "normal",
		subtitlePosition: "bottom",
		subtitleColor: "white",
		subtitleBackground: "none",
		updateSubtitlePreferences: mock(),
		subtitleOffset: 0,
		setSubtitleOffset: mock(),
		adjustSubtitleOffset: mock(),
	}),
}));

await mock.module("@/pages/player/hooks/use-client-capabilities", () => ({
	useClientCapabilities: () => ({ audioCodecs: ["aac", "ac3"] }),
}));

await mock.module("@/pages/player/hooks/use-player-local-preferences", () => ({
	useSubtitleFont: () => "default",
	useSubtitleOutline: () => "default",
	useSubtitleScale: () => 1,
}));

await mock.module("@/pages/player/components/player-subtitle-search-panel", () => ({
	PlayerSubtitleSearchPanel: NullComponent,
}));

const MAIN_AUDIO_NAME = /Main/;
const LEKTOR_AUDIO_NAME = /Lektor/;
const ENGLISH_SUBTITLE_NAME = /English \(Built-in\)/;
const POLISH_PGS_NAME = /Polish \(PGS \/ Graphics\)/;

const { PlayerAudioSubtitlesDialog } = await import("@/pages/player/components/player-audio-subtitles-dialog");
const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const DEFAULT_SUBTITLES = [
	{ id: "sub-srt", language: "en", format: "srt", type: "embedded" },
	{ id: "sub-pgs", language: "pl", format: "hdmv_pgs_subtitle", type: "embedded" },
];

afterEach(() => {
	cleanup();
	onAudioStreamChange.mockClear();
	setSelectedSubtitleId.mockClear();
	subtitlesLoading = false;
	subtitles = DEFAULT_SUBTITLES;
});
registerDomSuite();

describe("player audio/subtitles dialog track selection", () => {
	test("the selected audio and subtitle rows are pressed, the others are not", async () => {
		const view = render(<PlayerAudioSubtitlesDialog open onOpenChange={mock()} />);

		const mainAudio = await view.findByRole("button", { name: MAIN_AUDIO_NAME });
		const lektorAudio = view.getByRole("button", { name: LEKTOR_AUDIO_NAME });
		expect(mainAudio.getAttribute("aria-pressed")).toBe("true");
		expect(lektorAudio.getAttribute("aria-pressed")).toBe("false");

		const srtRow = view.getByRole("button", { name: ENGLISH_SUBTITLE_NAME });
		expect(srtRow.getAttribute("aria-pressed")).toBe("true");

		fireEvent.click(lektorAudio);
		expect(onAudioStreamChange).toHaveBeenCalledWith(1);
	});

	test("the bitmap subtitle row is not selectable and announces why, without relying on title", async () => {
		const view = render(<PlayerAudioSubtitlesDialog open onOpenChange={mock()} />);

		fireEvent.click(await view.findByRole("button", { name: "Show incompatible (1)" }));

		const pgsRow = view.getByRole("button", { name: POLISH_PGS_NAME });
		expect(pgsRow.getAttribute("aria-pressed")).toBe("false");
		expect(pgsRow.getAttribute("aria-disabled")).toBe("true");
		expect(pgsRow.getAttribute("title")).toBeNull();

		const reasonId = pgsRow.getAttribute("aria-describedby");
		expect(reasonId).toBeTruthy();
		expect(document.getElementById(reasonId ?? "")?.textContent).toContain("does not support graphic subtitles");

		fireEvent.click(pgsRow);
		expect(setSelectedSubtitleId).not.toHaveBeenCalled();
	});

	test("shows a loading row while the background subtitle list is still arriving", async () => {
		subtitlesLoading = true;
		const view = render(<PlayerAudioSubtitlesDialog open onOpenChange={mock()} />);

		await waitFor(() => expect(view.getByText("Loading…")).toBeTruthy());
	});

	test("says there are no subtitles available when the file has none", async () => {
		subtitles = [];
		const view = render(<PlayerAudioSubtitlesDialog open onOpenChange={mock()} />);

		await waitFor(() => expect(view.getByText(m.player_no_subtitles_available())).toBeTruthy());
		expect(view.getByRole("button", { name: m.common_disabled() })).toBeTruthy();
	});

	test("styling section headings sit at h3 under the dialog title, not h4", async () => {
		const view = render(<PlayerAudioSubtitlesDialog open onOpenChange={mock()} />);

		fireEvent.click(await view.findByRole("tab", { name: m.player_style_position_tab() }));
		await waitFor(() => expect(view.getByRole("heading", { level: 3, name: m.player_size() })).toBeTruthy());
		expect(view.queryByRole("heading", { level: 4 })).toBeNull();
	});
});
