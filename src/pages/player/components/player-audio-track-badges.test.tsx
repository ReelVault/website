import { describe, expect, test } from "bun:test";

import { renderToStaticMarkup } from "react-dom/server";

import { type AudioTrackBadgeFlags, AudioTrackBadges } from "@/pages/player/components/player-audio-track-badges";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

function badgesFor(stream: AudioTrackBadgeFlags): string {
	return renderToStaticMarkup(<AudioTrackBadges stream={stream} />);
}

describe("audio track badges", () => {
	test("shows the Commentary badge only for a commentary stream", () => {
		const markup = badgesFor({ isCommentary: true });
		expect(markup).toContain("Commentary");
		expect(markup).not.toContain(">AD<");
	});

	test("shows the AD badge only when the DTO flags a description track", () => {
		const markup = badgesFor({ isCommentary: false, isVisualImpaired: true });
		expect(markup).toContain(">AD<");
		expect(markup).toContain('aria-label="Audio description"');
		expect(markup).not.toContain("Commentary");
	});

	test("leaves a normal audio track unbadged", () => {
		expect(badgesFor({ isCommentary: false })).toBe("");
		expect(badgesFor({ isCommentary: false, isVisualImpaired: false })).toBe("");
	});

	test("shows both badges for a commentary track that is also audio-described", () => {
		const markup = badgesFor({ isCommentary: true, isVisualImpaired: true });
		expect(markup).toContain("Commentary");
		expect(markup).toContain(">AD<");
	});
});
