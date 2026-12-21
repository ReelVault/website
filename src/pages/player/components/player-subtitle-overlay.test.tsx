import { describe, expect, test } from "bun:test";

import { renderToStaticMarkup } from "react-dom/server";

import { type CueStyling, SubtitleCueItem } from "@/pages/player/components/player-subtitle-overlay";
import { parseSubtitles, SUBTITLE_SCRIPT_FALLBACK_CLASS } from "@/pages/player/components/player-subtitle-parser";
import { SUBTITLE_FONT_CLASSES, SUBTITLE_OUTLINE_CLASSES, subtitleFontSize } from "@/pages/player/utils/player-subtitle-style";

/** Each cue gets dir=auto; the script fallback token is added only for scripts outside the UI font. */
const styling: CueStyling = {
	sizeStyle: "1.5rem",
	colorClass: "text-white",
	bgClass: "bg-black/60",
	fontClass: "font-sans",
	outlineClass: "subtitle-outline-on",
};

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

describe("RTL subtitle cues", () => {
	test("an Arabic cue renders with dir=auto and the fallback font token", () => {
		const cue = cueFor("مرحبا بالعالم");

		expect(cue.dir).toBe("auto");
		expect(cue.fontClass).toBe(SUBTITLE_SCRIPT_FALLBACK_CLASS);

		const markup = renderToStaticMarkup(<SubtitleCueItem cue={cue} styling={styling} />);
		expect(markup).toContain('dir="auto"');
		expect(markup).toContain(SUBTITLE_SCRIPT_FALLBACK_CLASS);
		expect(markup).toContain("مرحبا بالعالم");
	});

	test("Hebrew and CJK cues get the same fallback token", () => {
		expect(cueFor("שלום עולם").fontClass).toBe(SUBTITLE_SCRIPT_FALLBACK_CLASS);
		expect(cueFor("你好世界").fontClass).toBe(SUBTITLE_SCRIPT_FALLBACK_CLASS);
		expect(cueFor("こんにちは世界").fontClass).toBe(SUBTITLE_SCRIPT_FALLBACK_CLASS);
	});

	test("an LTR cue keeps its original text and gets no fallback token", () => {
		const cue = cueFor("Hello world");

		expect(cue.dir).toBe("auto");
		expect(cue.fontClass).toBeUndefined();
		expect(cue.html).toBe("Hello world");

		const markup = renderToStaticMarkup(<SubtitleCueItem cue={cue} styling={styling} />);
		expect(markup).toContain('dir="auto"');
		expect(markup).not.toContain(SUBTITLE_SCRIPT_FALLBACK_CLASS);
		expect(markup).toContain("font-sans");
	});
});

describe("player-subtitle-style", () => {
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
