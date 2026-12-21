import { afterEach, describe, expect, mock, test } from "bun:test";

import type { ProfilePreferences } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { PREFERENCES } from "@/test-utils/viewer-fixture";
import type { ProfilePreferencesState } from "@/types/profile-preferences";

/**
 * Every playback field is server-backed and saves immediately through the
 * preferences mutation — no draft state, no resync merge, no Save button.
 * A fresh server identity (another session saved, a refetch landed, a
 * preferences reset) is adopted wholesale because the controls are
 * controlled by the cache. The footer keeps only the defaults reset.
 *
 * The preference fields are replaced by plain controls bound to the same
 * props the real fields receive; the subject under test is the section's
 * save wiring, not the presentational controls.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

let serverPreferences: ProfilePreferences = PREFERENCES;
const updateCalls: Array<Record<string, unknown>> = [];
let resetCalls = 0;
let preferencesPending = false;
let preferencesFailure: Error | null = null;
let refetchCalls = 0;

const profilesModule = await import("@/client/hooks/use-profile-preferences");
await mock.module("@/client/hooks/use-profile-preferences", () => ({
	...profilesModule,
	useProfilePreferences: () => ({
		preferences: preferencesPending || preferencesFailure ? undefined : serverPreferences,
		isLoading: preferencesPending,
		isSaving: false,
		error: preferencesFailure,
		refetch: () => {
			refetchCalls += 1;

			return Promise.resolve();
		},
		updatePreferences: (patch: Record<string, unknown>) => {
			updateCalls.push({ ...patch });
			// The real hook writes the saved preferences back to the cache;
			// mirror that so a rerender shows the server echo.
			const next: ProfilePreferences = { ...serverPreferences, ...patch };
			serverPreferences = next;

			return Promise.resolve(serverPreferences);
		},
	}),
	useResetProfilePreferences: () => ({
		mutateAsync: () => {
			resetCalls += 1;
			serverPreferences = PREFERENCES;

			return Promise.resolve(PREFERENCES);
		},
		isPending: false,
	}),
}));

function TestProfilePreferenceFields({
	preferences,
	onChange,
}: {
	preferences: ProfilePreferencesState;
	onChange: (patch: Partial<ProfilePreferencesState>) => void;
}) {
	return (
		<div>
			<select
				data-testid="theme"
				value={preferences.theme}
				onChange={(event) => onChange({ theme: event.currentTarget.value as ProfilePreferencesState["theme"] })}
			>
				<option value="system">system</option>
				<option value="light">light</option>
				<option value="dark">dark</option>
			</select>
			<label>
				<input
					type="checkbox"
					data-testid="autoplay"
					checked={preferences.autoplay}
					onChange={(event) => onChange({ autoplay: event.currentTarget.checked })}
				/>
				Autoplay
			</label>
			<input
				data-testid="continue-watching"
				type="number"
				value={preferences.continueWatchingMinutes}
				onChange={(event) => {
					const minutes = event.currentTarget.valueAsNumber;
					if (Number.isFinite(minutes)) onChange({ continueWatchingMinutes: minutes });
				}}
			/>
		</div>
	);
}

await mock.module("@/components/profile-preferences/profile-preference-fields", () => ({
	ProfilePreferenceFields: TestProfilePreferenceFields,
}));

const { PlaybackPreferencesSection } = await import("./playback-preferences-section");

afterEach(() => {
	cleanup();
	serverPreferences = PREFERENCES;
	updateCalls.length = 0;
	resetCalls = 0;
	preferencesPending = false;
	preferencesFailure = null;
	refetchCalls = 0;
});
registerDomSuite(() => mock.restore());

function renderSection() {
	return render(<PlaybackPreferencesSection profileId="profile-1" />);
}

describe("PlaybackPreferencesSection immediate saves", () => {
	test("shows a loading state while the server preferences are pending", () => {
		preferencesPending = true;
		const view = renderSection();

		expect(view.getByText(m.components_states_loading())).toBeTruthy();
		expect(view.queryByTestId("theme")).toBeNull();
	});

	test("shows a retryable error when the first preferences read fails", async () => {
		preferencesFailure = new Error("boom");
		const view = renderSection();

		expect(view.getByText(m.components_states_failed_to_load())).toBeTruthy();
		expect(view.queryByTestId("theme")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));

		await waitFor(() => expect(refetchCalls).toBe(1));
	});

	test("changing a field saves immediately, with no form or Save button", async () => {
		const view = renderSection();
		expect(view.container.querySelector("form")).toBeNull();
		expect(view.queryByRole("button", { name: m.admin_users_save_prefs() })).toBeNull();

		fireEvent.change(view.getByTestId("theme"), { target: { value: "dark" } });

		await waitFor(() => expect(updateCalls).toEqual([{ theme: "dark" }]));

		view.rerender(<PlaybackPreferencesSection profileId="profile-1" />);
		expect((view.getByTestId("theme") as HTMLSelectElement).value).toBe("dark");
	});

	test("re-picking the current value sends nothing", () => {
		const view = renderSection();

		act(() => {
			fireEvent.change(view.getByTestId("theme"), { target: { value: "system" } });
		});

		expect(updateCalls).toHaveLength(0);
	});

	test("a fresh server identity is adopted wholesale on rerender", () => {
		const view = renderSection();

		serverPreferences = { ...PREFERENCES, theme: "light", autoplay: false, continueWatchingMinutes: 99 };
		view.rerender(<PlaybackPreferencesSection profileId="profile-1" />);

		expect((view.getByTestId("theme") as HTMLSelectElement).value).toBe("light");
		expect((view.getByTestId("autoplay") as HTMLInputElement).checked).toBe(false);
		expect((view.getByTestId("continue-watching") as HTMLInputElement).value).toBe("99");
		expect(updateCalls).toHaveLength(0);
	});

	test("the footer keeps only the defaults reset, which re-seeds from the server", async () => {
		const view = renderSection();
		serverPreferences = { ...PREFERENCES, theme: "dark", autoplay: false };
		view.rerender(<PlaybackPreferencesSection profileId="profile-1" />);
		expect((view.getByTestId("theme") as HTMLSelectElement).value).toBe("dark");

		fireEvent.click(view.getByRole("button", { name: m.admin_settings_restore_default() }));

		await waitFor(() => expect(resetCalls).toBe(1));
		view.rerender(<PlaybackPreferencesSection profileId="profile-1" />);
		expect((view.getByTestId("theme") as HTMLSelectElement).value).toBe("system");
	});
});
