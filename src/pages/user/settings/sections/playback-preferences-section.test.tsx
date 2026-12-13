import { afterEach, describe, expect, mock, test } from "bun:test";
import type { ProfilePreferences } from "@reelvault/sdk";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { PREFERENCES } from "@/test-utils/bootstrap-fixture";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import type { ProfilePreferencesState } from "@/types/profile-preferences";

/**
 * The playback form holds its fields locally until Save. A fresh server
 * preferences identity (another session saved, a refetch landed) resyncs
 * per field: edited fields keep the user's value, untouched fields follow
 * the server — mirroring general-preferences-section.
 *
 * The preference fields are replaced by plain controls bound to the same
 * props the real fields receive; the subject under test is the section's
 * merge, not the presentational controls.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

let serverPreferences: ProfilePreferences = PREFERENCES;
const updateCalls: Array<Record<string, unknown>> = [];
const setThemeCalls: string[] = [];

const profilesModule = await import("@/client/hooks/use-profiles");
await mock.module("@/client/hooks/use-profiles", () => ({
	...profilesModule,
	useProfilePreferences: () => ({
		preferences: serverPreferences,
		isLoading: false,
		isSaving: false,
		error: null,
		refetch: () => Promise.resolve(),
		updatePreferences: (patch: Record<string, unknown>) => {
			updateCalls.push({ ...patch });

			return Promise.resolve({ ...serverPreferences, ...patch });
		},
	}),
	useResetProfilePreferences: () => ({ mutateAsync: () => Promise.resolve(PREFERENCES), isPending: false }),
}));

await mock.module("@/components/theme-provider", () => ({
	useTheme: () => ({
		setTheme: (theme: string) => {
			setThemeCalls.push(theme);
		},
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
				onChange={(event) => onChange({ continueWatchingMinutes: Number(event.currentTarget.value) })}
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
	setThemeCalls.length = 0;
});
registerDomSuite(() => mock.restore());

function renderSection() {
	return render(<PlaybackPreferencesSection profileId="profile-1" />);
}

function submitForm(view: ReturnType<typeof renderSection>) {
	const form = view.container.querySelector("form");
	if (!form) throw new Error("preferences form not rendered");
	act(() => {
		fireEvent.submit(form);
	});
}

describe("PlaybackPreferencesSection resync merge", () => {
	test("a server identity change preserves the edited theme and adopts untouched fields", async () => {
		const view = renderSection();
		expect((view.getByTestId("theme") as HTMLSelectElement).value).toBe("system");

		fireEvent.change(view.getByTestId("theme"), { target: { value: "dark" } });
		expect((view.getByTestId("theme") as HTMLSelectElement).value).toBe("dark");

		// Another session saved in the meantime: fresh identity, server theme
		// and untouched fields moved.
		setThemeCalls.length = 0;
		serverPreferences = { ...PREFERENCES, theme: "light", autoplay: false, continueWatchingMinutes: 99 };
		view.rerender(<PlaybackPreferencesSection profileId="profile-1" />);

		expect((view.getByTestId("theme") as HTMLSelectElement).value).toBe("dark");
		expect((view.getByTestId("autoplay") as HTMLInputElement).checked).toBe(false);
		expect((view.getByTestId("continue-watching") as HTMLInputElement).value).toBe("99");
		// The resync must not re-apply the server theme over the edit.
		expect(setThemeCalls).not.toContain("light");

		// Saving afterwards sends only the still-edited field against the
		// current server preferences.
		submitForm(view);
		await waitFor(() => expect(updateCalls).toHaveLength(1));
		expect(updateCalls[0]).toEqual({ theme: "dark" });
	});

	test("a clean form adopts every new server value on an identity change", () => {
		const view = renderSection();

		serverPreferences = { ...PREFERENCES, theme: "light", autoplay: false, continueWatchingMinutes: 99 };
		view.rerender(<PlaybackPreferencesSection profileId="profile-1" />);

		expect((view.getByTestId("theme") as HTMLSelectElement).value).toBe("light");
		expect((view.getByTestId("autoplay") as HTMLInputElement).checked).toBe(false);
		expect((view.getByTestId("continue-watching") as HTMLInputElement).value).toBe("99");
	});
});
