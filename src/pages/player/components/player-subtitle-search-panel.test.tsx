import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The preferred-language chips are a single-choice control: the active chip
 * must announce itself (`aria-pressed`) instead of only changing colour.
 */

ensureDom();
overwriteGetLocale(() => "en");

let subtitleLanguage = "en";
const setSubtitleLanguageCalls: string[] = [];

await mock.module("@/pages/player/player-context", () => ({
	usePlayerSubtitles: () => ({
		subtitleLanguage,
		setSubtitleLanguage: (language: string) => {
			setSubtitleLanguageCalls.push(language);
			subtitleLanguage = language;
		},
		preferredSubtitleLanguages: ["en", "pl", "de"],
		subtitleCandidates: [],
		downloadingCandidateId: null,
		isSearchingSubtitles: false,
		isSearchError: false,
		isDownloadingSubtitle: false,
		isDownloadError: false,
		searchSubtitles: () => undefined,
		downloadSubtitle: () => undefined,
	}),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { PlayerSubtitleSearchPanel } = await import("@/pages/player/components/player-subtitle-search-panel");

beforeEach(() => {
	subtitleLanguage = "en";
	setSubtitleLanguageCalls.length = 0;
});

afterEach(() => {
	cleanup();
});

registerDomSuite(() => {
	mock.restore();
});

function chip(view: ReturnType<typeof render>, code: string): HTMLElement {
	return view.getByRole("button", { name: code });
}

describe("player subtitle search language chips", () => {
	test("the chip matching the current language is pressed, the others are not", () => {
		const view = render(<PlayerSubtitleSearchPanel />);

		expect(chip(view, "en").getAttribute("aria-pressed")).toBe("true");
		expect(chip(view, "pl").getAttribute("aria-pressed")).toBe("false");
		expect(chip(view, "de").getAttribute("aria-pressed")).toBe("false");
	});

	test("clicking a chip moves the pressed state to it", () => {
		const view = render(<PlayerSubtitleSearchPanel />);

		fireEvent.click(chip(view, "pl"));
		expect(setSubtitleLanguageCalls).toEqual(["pl"]);

		view.rerender(<PlayerSubtitleSearchPanel />);

		expect(chip(view, "pl").getAttribute("aria-pressed")).toBe("true");
		expect(chip(view, "en").getAttribute("aria-pressed")).toBe("false");
	});
});
