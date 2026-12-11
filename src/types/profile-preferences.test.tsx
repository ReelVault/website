import { describe, expect, test } from "bun:test";
import { PREFERENCES } from "@/test-utils/bootstrap-fixture";
import { diffPreferences, toPreferencesState } from "@/types/profile-preferences";

describe("audio language mode preference", () => {
	test("maps the server value into state and sends only a changed mode back", () => {
		const synced = { ...PREFERENCES, audioLanguageMode: "profile" as const };
		const state = toPreferencesState(synced);

		expect(state.audioLanguageMode).toBe("profile");
		expect(diffPreferences(state, synced)).toEqual({});
		expect(diffPreferences({ ...state, audioLanguageMode: "original" }, synced)).toEqual({ audioLanguageMode: "original" });
	});
});
