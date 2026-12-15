import type { ProfilePreferences, UpdateProfilePreferences } from "@reelvault/sdk";

/**
 * Preference keys whose server value is nullable (`string | null`): the form
 * edits a cleared value as "" for "none". Derived from the SDK type, so a new
 * nullable preference joins this set without a website edit.
 */
type NullablePreferenceKey = {
	[K in keyof ProfilePreferences]: null extends ProfilePreferences[K] ? K : never;
}[keyof ProfilePreferences];

/**
 * Editable preferences state, derived from the SDK `ProfilePreferences`:
 * every field except `profileId` (identity, not editable state — the one
 * intentional exclusion), with nullable fields widened to their form shape.
 * Adding a preference in the SDK therefore breaks the `EMPTY_PREFERENCES`
 * literal below (and the key round-trip test) instead of being silently
 * dropped by the mapping/diff.
 */
export type ProfilePreferencesState = Omit<ProfilePreferences, "profileId" | NullablePreferenceKey> & Record<NullablePreferenceKey, string>;

export type PreferenceStateKey = keyof ProfilePreferencesState;

/**
 * Shipped defaults in state shape (nullable cleared languages as "").
 * These are form defaults only — the server owns the runtime defaults an
 * admin may override; the SDK schema carries no default values to import.
 */
export const EMPTY_PREFERENCES: ProfilePreferencesState = {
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

/**
 * Every editable preference key, derived from the defaults object above so
 * the key list can never drift from the state shape. Runtime-free on
 * purpose: the SDK exports the fields schema but no runtime key list or
 * defaults object to import without pulling the schema runtime in.
 */
export const PREFERENCE_STATE_KEYS: readonly PreferenceStateKey[] = Object.keys(EMPTY_PREFERENCES).filter(
	(key): key is PreferenceStateKey => key in EMPTY_PREFERENCES,
);

/**
 * A cleared form value ("") and the server's cleared value (null) are the
 * same preference. Only nullable fields ever differ that way, so the
 * normalization is key-independent: "" normalizes to null for comparison.
 */
export function normalizedPreferenceValue(
	value: string | number | boolean | null | undefined,
): string | number | boolean | null | undefined {
	return value === "" ? null : value;
}

/**
 * Maps server preferences onto the editable preferences state. Every SDK
 * field rides along via the rest spread (only `profileId` is dropped); the
 * nullable fields — see `NullablePreferenceKey` — are the one place the
 * mapping is explicit: a null server value becomes the form's "" ("none").
 * A new nullable SDK preference fails the return type until it is added
 * here, so it cannot be silently carried over as `null`.
 */
export function toPreferencesState(value: ProfilePreferences): ProfilePreferencesState {
	const { audioLanguage, profileId: _profileId, subtitleFallbackLanguages, subtitleLanguage, ...rest } = value;

	return {
		...rest,
		audioLanguage: audioLanguage ?? "",
		subtitleFallbackLanguages: subtitleFallbackLanguages ?? "",
		subtitleLanguage: subtitleLanguage ?? "",
	};
}

export function diffPreferences(next: ProfilePreferencesState, synced: ProfilePreferences): UpdateProfilePreferences {
	const delta: Record<string, unknown> = {};
	for (const key of PREFERENCE_STATE_KEYS) {
		if (normalizedPreferenceValue(next[key]) !== normalizedPreferenceValue(synced[key])) {
			delta[key] = next[key];
		}
	}

	return delta;
}
