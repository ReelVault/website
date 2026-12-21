import { describe, expect, test } from "bun:test";

import { renderToStaticMarkup } from "react-dom/server";

import { type SubtitleTrackBadgeFlags, SubtitleTrackBadges } from "@/pages/player/components/player-subtitle-track-badges";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

function badgesFor(subtitle: SubtitleTrackBadgeFlags): string {
	return renderToStaticMarkup(<SubtitleTrackBadges subtitle={subtitle} />);
}

describe("subtitle track badges", () => {
	test("shows MT only when the track is machine translated", () => {
		const markup = badgesFor({ format: "srt", machineTranslated: true });
		expect(markup).toContain(">MT<");
		expect(markup).toContain('aria-label="Machine translated"');
		expect(badgesFor({ format: "srt", machineTranslated: false })).not.toContain("MT");
	});

	test("shows the foreign-parts badge only when flagged", () => {
		const markup = badgesFor({ format: "srt", foreignPartsOnly: true });
		expect(markup).toContain("Foreign parts only");
		expect(badgesFor({ format: "srt", foreignPartsOnly: false })).not.toContain("Foreign parts only");
	});

	test("shows SDH and forced badges only when flagged", () => {
		const markup = badgesFor({ format: "srt", isHearingImpaired: true, isForced: true });
		expect(markup).toContain(">SDH<");
		expect(markup).toContain('aria-label="Subtitles for the deaf and hard of hearing"');
		expect(markup).toContain(">Forced<");
		expect(badgesFor({ format: "srt", isHearingImpaired: false, isForced: false })).toBe("");
	});

	test("shows the literal frame rate only for image-based tracks with a known rate", () => {
		const markup = badgesFor({ format: "pgssub", fps: 23.976 });
		expect(markup).toContain("23.976 fps");
		expect(markup).toContain('aria-label="Subtitle frame rate: 23.976 fps"');
		expect(badgesFor({ format: "pgssub", fps: 25 })).toContain("25 fps");
		expect(badgesFor({ format: "srt", fps: 23.976 })).not.toContain("fps");
		expect(badgesFor({ format: "pgssub", fps: null })).not.toContain("fps");
	});

	test("renders every flagged badge together", () => {
		const markup = badgesFor({
			format: "dvd_subtitle",
			isHearingImpaired: true,
			isForced: true,
			machineTranslated: true,
			foreignPartsOnly: true,
			fps: 29.97,
		});
		expect(markup).toContain(">SDH<");
		expect(markup).toContain(">Forced<");
		expect(markup).toContain(">MT<");
		expect(markup).toContain("Foreign parts only");
		expect(markup).toContain("29.97 fps");
	});

	test("legacy subtitles without the new fields render nothing", () => {
		expect(badgesFor({ format: "srt" })).toBe("");
		expect(badgesFor({})).toBe("");
	});
});
