import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { renderToString } from "react-dom/server";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { PREFERENCES } from "@/test-utils/viewer-fixture";

/** The tri-state mode is an ordinary profile preference: it maps to state, into the save delta and back. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { toPreferencesState } = await import("@/types/profile-preferences");
const { LanguageSelectionPreferences } = await import("@/components/profile-preferences/language-selection-preferences");

const updatePreferences = mock((_patch: Record<string, unknown>) => Promise.resolve());
const profilesModule = await import("@/client/hooks/use-profile-preferences");
await mock.module("@/client/hooks/use-profile-preferences", () => ({
	...profilesModule,
	useProfilePreferences: () => ({ preferences: undefined, updatePreferences, isSaving: false, isLoading: false }),
	useResetProfilePreferences: () => ({ mutateAsync: () => Promise.resolve(PREFERENCES), isPending: false }),
}));
const { PlaybackPreferencesSection } = await import("@/pages/user/settings/sections/playback-preferences-section");

afterEach(() => {
	cleanup();
	updatePreferences.mockClear();
});
afterAll(() => {
	overwriteGetLocale(() => "en");
	unregisterDom();
});

describe("audio language mode preference", () => {
	test("renders a labeled select with its accessible description and all three options", () => {
		const state = toPreferencesState(PREFERENCES);
		const html = renderToString(<LanguageSelectionPreferences preferences={state} onChange={() => undefined} />);

		expect(html).toContain('aria-label="Audio selection"');
		expect(html).toContain('aria-describedby="audio-language-mode-description"');
		expect(html).toContain("Choose which audio track the player selects automatically.");
		expect(html).toContain("Pinned per title");
		expect(
			[m.settings_audio_mode_profile(), m.settings_audio_mode_original(), m.settings_audio_mode_pinned()].map((label) => String(label)),
		).toEqual(["Profile language", "Original track", "Pinned per title"]);
	});

	test("the playback section shows a loading state until server preferences load — no draft, no Save", () => {
		const view = render(<PlaybackPreferencesSection profileId="profile-1" />);

		// Preferences are controlled by the server cache now: before they load
		// there is no editable draft (and no full-payload save) to fall back to,
		// only the loading state.
		expect(view.getByText(m.components_states_loading())).toBeTruthy();
		expect(view.queryByRole("button", { name: m.admin_users_save_prefs() })).toBeNull();
		expect(updatePreferences).not.toHaveBeenCalled();
	});
});
