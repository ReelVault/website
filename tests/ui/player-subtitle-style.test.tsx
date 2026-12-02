import { afterAll, describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { CueStyling } from "@/pages/player/components/player-subtitle-overlay";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const {
	getStoredSubtitleFont,
	getStoredSubtitleOutline,
	getStoredSubtitleScale,
	storeSubtitleFont,
	storeSubtitleOutline,
	storeSubtitleScale,
} = await import("@/pages/player/utils/player-preferences.storage");
const { SUBTITLE_FONT_CLASSES, SUBTITLE_OUTLINE_CLASSES, subtitleFontSize } = await import("@/pages/player/utils/player-subtitle-style");
const { SubtitleCueItem } = await import("@/pages/player/components/player-subtitle-overlay");
const { parseSubtitles } = await import("@/pages/player/components/player-subtitle-parser");

function cueFor(text: string) {
	const cue = parseSubtitles(`WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n${text}`)[0];
	if (!cue) throw new Error("expected a cue");

	return cue;
}

function stylingFor(font: "sans" | "heading" | "mono", outline: "on" | "off"): CueStyling {
	return {
		sizeStyle: subtitleFontSize("normal"),
		colorClass: "text-white",
		bgClass: "bg-black/60",
		fontClass: SUBTITLE_FONT_CLASSES[font],
		outlineClass: SUBTITLE_OUTLINE_CLASSES[outline],
	};
}

afterAll(() => {
	localStorage.clear();
	overwriteGetLocale(() => "en");
	unregisterDom();
});

describe("locally persisted subtitle styling", () => {
	test("keeps the original font, outline and 100% scale as defaults", () => {
		localStorage.clear();
		expect(getStoredSubtitleFont()).toBe("sans");
		expect(getStoredSubtitleOutline()).toBe("on");
		expect(getStoredSubtitleScale()).toBe(100);

		const markup = renderToStaticMarkup(<SubtitleCueItem cue={cueFor("Hello")} styling={stylingFor("sans", "on")} />);
		expect(markup).toContain("font-sans");
		expect(markup).toContain("subtitle-outline-on");
		expect(markup).not.toContain("text-shadow");
	});

	test("persists font, outline and scale in localStorage", () => {
		localStorage.clear();
		storeSubtitleFont("mono");
		storeSubtitleOutline("off");
		storeSubtitleScale(144);

		expect(getStoredSubtitleFont()).toBe("mono");
		expect(getStoredSubtitleOutline()).toBe("off");
		expect(getStoredSubtitleScale()).toBe(140);
		expect(localStorage.getItem("reelvault:player:subtitleFont")).toBe("mono");
		expect(localStorage.getItem("reelvault:player:subtitleOutline")).toBe("off");
		expect(localStorage.getItem("reelvault:player:subtitleScale")).toBe("140");
	});

	test("renders the selected font and outline token on a cue", () => {
		const markup = renderToStaticMarkup(<SubtitleCueItem cue={cueFor("Hello")} styling={stylingFor("heading", "off")} />);
		expect(markup).toContain("font-heading");
		expect(markup).toContain("subtitle-outline-off");
		expect(markup).not.toContain("subtitle-outline-on");

		const fallback = renderToStaticMarkup(<SubtitleCueItem cue={cueFor("مرحبا")} styling={stylingFor("heading", "off")} />);
		expect(fallback).toContain("font-subtitle-fallback");
		expect(fallback).not.toContain("font-heading");
	});
});
