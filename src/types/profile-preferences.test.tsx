import { describe, expect, test } from "bun:test";
import { ProfilePreferenceDefaultsSchema, ProfilePreferencesSchema } from "@reelvault/sdk/common";
import { PREFERENCES } from "@/test-utils/bootstrap-fixture";
import {
	diffPreferences,
	EMPTY_PREFERENCES,
	PREFERENCE_STATE_KEYS,
	type PreferenceStateKey,
	type ProfilePreferencesState,
	toPreferencesState,
} from "@/types/profile-preferences";

/**
 * The website state is derived from the SDK contract: every SDK preference key
 * (minus `profileId`, which is not editable state) must appear in the state
 * keys and in the shipped defaults, and every key must round-trip through
 * `toPreferencesState`/`diffPreferences`. A new SDK preference that the
 * website forgets fails here (and at the `EMPTY_PREFERENCES` type) instead of
 * being silently dropped.
 */

/** Shipped server defaults in state shape (nullable cleared languages as ""). */
const SHIPPED_DEFAULTS: ProfilePreferencesState = {
	language: "en",
	theme: "system",
	autoplay: false,
	autoSkipIntro: false,
	autoSkipCredits: false,
	autoSkipRecap: false,
	audioLanguage: "",
	audioLanguageMode: "pinned",
	subtitleLanguage: "",
	subtitleFallbackLanguages: "",
	subtitlesEnabled: true,
	forcedSubtitlesOnly: false,
	autoForcedSubtitles: true,
	preferHearingImpaired: false,
	continueWatchingMinutes: 2,
	resumeRewindSeconds: 0,
	hideRatingOverlay: false,
	hdrMode: "auto",
	maxStreamingBitrateKbps: 0,
	mutedNotificationTypes: "",
	hiddenPages: "",
	subtitleSize: "normal",
	subtitlePosition: "bottom",
	subtitleColor: "white",
	subtitleBackground: "semi",
};

function alteredValue(
	key: PreferenceStateKey,
	value: ProfilePreferencesState[PreferenceStateKey],
): ProfilePreferencesState[PreferenceStateKey] {
	if (typeof value === "boolean") return !value;
	if (typeof value === "number") return value + 7;

	return value === "" ? `${key}-changed` : `${value}-changed`;
}

describe("audio language mode preference", () => {
	test("maps the server value into state and sends only a changed mode back", () => {
		const synced = { ...PREFERENCES, audioLanguageMode: "profile" as const };
		const state = toPreferencesState(synced);

		expect(state.audioLanguageMode).toBe("profile");
		expect(diffPreferences(state, synced)).toEqual({});
		expect(diffPreferences({ ...state, audioLanguageMode: "original" }, synced)).toEqual({ audioLanguageMode: "original" });
	});
});

describe("preference state keys vs the SDK contract", () => {
	test("covers exactly the SDK preference fields minus profileId, in schema order", () => {
		const schemaKeys = Object.keys(ProfilePreferenceDefaultsSchema.properties);
		const fullKeys = Object.keys(ProfilePreferencesSchema.properties);

		const stateKeys: string[] = [...PREFERENCE_STATE_KEYS];

		expect(fullKeys).toEqual(["profileId", ...schemaKeys]);
		expect(stateKeys).toEqual(schemaKeys);
		expect(Object.keys(EMPTY_PREFERENCES)).toEqual(schemaKeys);
	});

	test("the shipped defaults match the server defaults in state shape", () => {
		expect(EMPTY_PREFERENCES).toEqual(SHIPPED_DEFAULTS);
	});
});

describe("preference round-trip over every key", () => {
	test("every key maps server → state → diff without loss, and a change to any single key diffs to exactly that key", () => {
		// Distinct non-default values on every field, nullable ones filled.
		const synced: ProfilePreferencesState = {
			...SHIPPED_DEFAULTS,
			language: "de",
			theme: "dark",
			autoplay: true,
			autoSkipIntro: true,
			audioLanguage: "de",
			audioLanguageMode: "original",
			subtitleLanguage: "fr",
			subtitleFallbackLanguages: "en,de",
			continueWatchingMinutes: 42,
			resumeRewindSeconds: 9,
			hideRatingOverlay: true,
			hdrMode: "toneMapToSdr",
			maxStreamingBitrateKbps: 8000,
			mutedNotificationTypes: "download.completed",
			hiddenPages: "collections",
			subtitleSize: "large",
			subtitlePosition: "top",
			subtitleColor: "yellow",
			subtitleBackground: "solid",
		};
		const server = { ...PREFERENCES, ...synced };
		const state = toPreferencesState(server);

		expect(state).toEqual(synced);
		expect(diffPreferences(state, server)).toEqual({});

		for (const key of PREFERENCE_STATE_KEYS) {
			const altered = alteredValue(key, state[key]);
			const changed: ProfilePreferencesState = { ...state, [key]: altered };

			expect(diffPreferences(changed, server)).toEqual({ [key]: altered });
		}
	});

	test('a cleared nullable language ("" in state, null on the server) is not a change', () => {
		const state = toPreferencesState(PREFERENCES);

		expect(state.audioLanguage).toBe("");
		expect(state.subtitleLanguage).toBe("");
		expect(state.subtitleFallbackLanguages).toBe("");
		expect(diffPreferences(state, PREFERENCES)).toEqual({});
	});
});
