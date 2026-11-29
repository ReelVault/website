import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { PREFERENCES } from "../bootstrap-fixture";
import { ensureDom, unregisterDom } from "./register-dom";

/** The tri-state mode is an ordinary profile preference: it maps to state, into the save delta and back. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { diffPreferences, toPreferencesState } = await import("@/types/profile-preferences");
const { LanguageSelectionPreferences } = await import("@/components/profile-preferences/language-selection-preferences");

const updatePreferences = mock((_patch: Record<string, unknown>) => Promise.resolve());
const profilesModule = await import("@/client/hooks/use-profiles");
await mock.module("@/client/hooks/use-profiles", () => ({
	...profilesModule,
	useProfilePreferences: () => ({ preferences: undefined, updatePreferences, isSaving: false, isLoading: false }),
	useResetProfilePreferences: () => ({ mutateAsync: () => Promise.resolve(PREFERENCES), isPending: false }),
}));
const themesModule = await import("next-themes");
await mock.module("next-themes", () => ({ ...themesModule, useTheme: () => ({ setTheme: () => undefined, theme: "system" }) }));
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
	test("maps the server value into state and sends only a changed mode back", () => {
		const synced = { ...PREFERENCES, audioLanguageMode: "profile" as const };
		const state = toPreferencesState(synced);

		expect(state.audioLanguageMode).toBe("profile");
		expect(diffPreferences(state, synced)).toEqual({});
		expect(diffPreferences({ ...state, audioLanguageMode: "original" }, synced)).toEqual({ audioLanguageMode: "original" });
	});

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

	test("includes the pinned mode in the full save payload before preferences are loaded", async () => {
		const view = render(<PlaybackPreferencesSection profileId="profile-1" />);

		fireEvent.click(view.getByRole("button", { name: m.admin_users_save_prefs() }));

		await waitFor(() => expect(updatePreferences).toHaveBeenCalledTimes(1));
		expect(updatePreferences.mock.calls[0]?.[0]).toMatchObject({ audioLanguageMode: "pinned" });
	});
});
