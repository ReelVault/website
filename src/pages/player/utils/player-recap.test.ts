import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { MediaMarker } from "@reelvault/sdk";

import { findRecapMarker, shouldAutoSkipMarker } from "@/pages/player/utils/player-recap";

const SRC = join(import.meta.dir, "..", "..", "..");

function marker(id: string, type: MediaMarker["type"], mediaFileId = "file-1"): MediaMarker {
	return {
		id,
		mediaFileId,
		type,
		startSeconds: 10,
		endSeconds: 40,
		label: null,
		source: "manual",
		pluginId: null,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
	};
}

describe("recap marker lookup", () => {
	test("finds the recap of the loaded file, not another type or file", () => {
		const markers = [marker("intro-1", "intro"), marker("recap-1", "recap"), marker("recap-2", "recap", "file-2")];

		expect(findRecapMarker(markers, "file-1")?.id).toBe("recap-1");
	});

	test("has no recap to replay when the file carries none", () => {
		expect(findRecapMarker([marker("intro-1", "intro")], "file-1")).toBeUndefined();
		expect(findRecapMarker([], "file-1")).toBeUndefined();
	});
});

describe("recap auto-skip decision", () => {
	const recap = marker("recap-1", "recap");

	test("auto-skips the recap when the profile asks for it", () => {
		expect(shouldAutoSkipMarker({ marker: recap, autoSkipRecap: true, lastAutoSkippedMarkerId: null })).toBe(true);
	});

	test("bypasses auto-skip once for a replay, then resumes normal behavior", () => {
		const duringReplay = shouldAutoSkipMarker({ marker: recap, autoSkipRecap: true, lastAutoSkippedMarkerId: recap.id });
		const nextEntry = shouldAutoSkipMarker({ marker: recap, autoSkipRecap: true, lastAutoSkippedMarkerId: null });

		expect(duringReplay).toBe(false);
		expect(nextEntry).toBe(true);
	});

	test("other marker types keep their auto-skip behavior", () => {
		expect(shouldAutoSkipMarker({ marker: marker("intro-1", "intro"), autoSkipIntro: true, lastAutoSkippedMarkerId: null })).toBe(true);
		expect(shouldAutoSkipMarker({ marker: marker("credits-1", "credits"), autoSkipCredits: true, lastAutoSkippedMarkerId: null })).toBe(
			true,
		);
		expect(shouldAutoSkipMarker({ marker: marker("chapter-1", "chapter"), autoSkipIntro: true, lastAutoSkippedMarkerId: null })).toBe(
			false,
		);
	});

	test("does not auto-skip when the preference is off or the marker was already handled", () => {
		expect(shouldAutoSkipMarker({ marker: recap, autoSkipRecap: false, lastAutoSkippedMarkerId: null })).toBe(false);
		expect(shouldAutoSkipMarker({ marker: recap, autoSkipRecap: true, lastAutoSkippedMarkerId: "other-marker" })).toBe(true);
	});
});

describe("player controller replay wiring", () => {
	const controller = readFileSync(join(SRC, "pages", "player", "hooks", "use-player-controller.hook.ts"), "utf8");

	test("replay seeks to the recap start and suppresses only this entry", () => {
		expect(controller).toContain("findRecapMarker(markers, mediaFileId)");
		expect(controller).toContain("detach(() => seek(recap.startSeconds))");
		expect(controller).toContain("lastAutoSkippedMarkerIdRef.current = recap.id");
		expect(controller).toContain("shouldAutoSkipMarker({");
	});

	test("leaving a marker clears the one-shot override for the next entry", () => {
		expect(controller).toContain("if (!activeMarker) {");
		expect(controller).toContain("lastAutoSkippedMarkerIdRef.current = null;");
	});
});
