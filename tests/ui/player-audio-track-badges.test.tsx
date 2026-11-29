import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { type AudioTrackBadgeFlags, AudioTrackBadges, hasAudioDescriptionFlag } from "@/pages/player/components/player-audio-track-badges";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

function badgesFor(stream: AudioTrackBadgeFlags): string {
	return renderToStaticMarkup(<AudioTrackBadges stream={stream} />);
}

describe("audio track badges", () => {
	test("shows the Commentary badge only for a commentary stream", () => {
		const markup = badgesFor({ isCommentary: true });
		expect(markup).toContain("Commentary");
		expect(markup).not.toContain("Audio description");
	});

	test("shows the AD badge only when the DTO flags a description track", () => {
		const explicit = badgesFor({ isCommentary: false, isAudioDescription: true });
		expect(explicit).toContain("Audio description");
		expect(explicit).not.toContain("Commentary");

		const companion = badgesFor({ isCommentary: false, isVisualImpaired: true });
		expect(companion).toContain("Audio description");
		expect(hasAudioDescriptionFlag({ isVisualImpaired: true })).toBe(true);
	});

	test("leaves a normal audio track unbadged", () => {
		expect(badgesFor({ isCommentary: false })).toBe("");
		expect(badgesFor({ isCommentary: false, isAudioDescription: false, isVisualImpaired: false })).toBe("");
		expect(hasAudioDescriptionFlag({})).toBe(false);
	});
});
