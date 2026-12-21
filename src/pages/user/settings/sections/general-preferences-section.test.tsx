import { afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { DEFAULT_DETAILS_VIEW_PREFERENCES, getDetailsViewPreferences, setDetailsViewPreferences } from "@/utils/details-view-preferences";

/**
 * Every server-backed control in the general section saves immediately
 * through the preferences mutation — there is no draft state, no per-field
 * resync merge and no Save button. The language baseline is the UI locale
 * the select mirrors, not the server-stored language, so changing an
 * unrelated field never persists the device locale as the profile language.
 * Local-only blocks live under the "This device" group with its own reset.
 *
 * The grid is replaced by plain selects bound to the same props the real
 * grid receives; the subject under test is the section's save wiring.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

interface MockPreferences {
	id: string;
	language: string;
	theme: "system" | "light" | "dark";
	continueWatchingMinutes: number;
	hideRatingOverlay: boolean;
	mutedNotificationTypes: string;
	hiddenPages: string;
}

function makePreferences(overrides: Partial<MockPreferences> = {}): MockPreferences {
	return {
		id: "profile-1",
		// The server-stored language deliberately diverges from the UI
		// locale ("en") the select mirrors.
		language: "pl",
		theme: "light",
		continueWatchingMinutes: 2,
		hideRatingOverlay: false,
		mutedNotificationTypes: "",
		hiddenPages: "",
		...overrides,
	};
}

let serverPreferences: MockPreferences = makePreferences();
const updateCalls: Array<Record<string, unknown>> = [];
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
			const next: MockPreferences = { ...serverPreferences, ...patch };
			serverPreferences = next;

			return Promise.resolve(serverPreferences);
		},
	}),
}));

function TestGeneralPreferencesGrid({
	preferences,
	onChange,
}: {
	preferences: { language: string; theme: string; continueWatchingMinutes: number; hideRatingOverlay: boolean };
	onChange: (patch: Record<string, unknown>) => void;
}) {
	return (
		<div>
			<select data-testid="language" value={preferences.language} onChange={(event) => onChange({ language: event.currentTarget.value })}>
				<option value="en">English</option>
				<option value="pl">Polski</option>
			</select>
			<select data-testid="theme" value={preferences.theme} onChange={(event) => onChange({ theme: event.currentTarget.value })}>
				<option value="system">System</option>
				<option value="light">Light</option>
				<option value="dark">Dark</option>
			</select>
			<select
				data-testid="continue-watching"
				value={String(preferences.continueWatchingMinutes)}
				onChange={(event) => onChange({ continueWatchingMinutes: Number(event.currentTarget.value) })}
			>
				<option value="2">2</option>
				<option value="5">5</option>
				<option value="10">10</option>
			</select>
			<label>
				<input
					type="checkbox"
					data-testid="hide-rating-overlay"
					checked={preferences.hideRatingOverlay}
					onChange={(event) => onChange({ hideRatingOverlay: event.currentTarget.checked })}
				/>
				Hide rating overlay
			</label>
		</div>
	);
}

await mock.module("@/components/profile-preferences/general-preferences-grid", () => ({
	GeneralPreferencesGrid: TestGeneralPreferencesGrid,
}));

for (const [path, name] of [
	["@/components/profile-preferences/dashboard-row-preferences", "DashboardRowPreferences"],
	["@/components/profile-preferences/details-view-preferences", "DetailsViewPreferences"],
	["@/components/profile-preferences/library-view-preferences", "LibraryViewPreferences"],
	["@/components/profile-preferences/spoiler-free-preference", "SpoilerFreePreference"],
	["@/components/profile-preferences/web-display-preferences", "WebDisplayPreferences"],
] as const) {
	await mock.module(path, () => ({ [name]: () => null }));
}

await mock.module("@/pages/user/settings/components/notification-categories", () => ({ NotificationCategories: () => null }));
await mock.module("@/pages/user/settings/components/muted-notification-types", () => ({ MutedNotificationTypes: () => null }));
await mock.module("@/pages/user/settings/components/hidden-pages", () => ({ HiddenPages: () => null }));
await mock.module("@/pages/user/settings/components/copy-preferences-dialog", () => ({
	CopyPreferencesDialog: () => null,
}));

const { GeneralPreferencesSection } = await import("./general-preferences-section");

afterEach(() => {
	cleanup();
	serverPreferences = makePreferences();
	updateCalls.length = 0;
	preferencesPending = false;
	preferencesFailure = null;
	refetchCalls = 0;
	localStorage.clear();
});
registerDomSuite(() => mock.restore());

function renderSection() {
	return render(<GeneralPreferencesSection profileId="profile-1" />);
}

function selectValue(view: ReturnType<typeof renderSection>, testId: string): string {
	return (view.getByTestId(testId) as HTMLSelectElement).value;
}

describe("GeneralPreferencesSection immediate saves", () => {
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

	test("changing the theme saves immediately, with no form or Save button", async () => {
		const view = renderSection();
		expect(view.container.querySelector("form")).toBeNull();
		expect(view.queryByRole("button", { name: m.admin_users_save_prefs() })).toBeNull();

		fireEvent.change(view.getByTestId("theme"), { target: { value: "dark" } });

		await waitFor(() => expect(updateCalls).toHaveLength(1));
		expect(updateCalls[0]).toEqual({ theme: "dark" });

		// The server echo lands in the cache and the control adopts it.
		view.rerender(<GeneralPreferencesSection profileId="profile-1" />);
		expect(selectValue(view, "theme")).toBe("dark");
	});

	test("saving only the theme sends no language patch when the UI locale diverges from the stored language", async () => {
		const view = renderSection();
		fireEvent.change(view.getByTestId("theme"), { target: { value: "dark" } });

		await waitFor(() => expect(updateCalls).toHaveLength(1));
		expect("language" in (updateCalls[0] ?? {})).toBe(false);
	});

	test("explicitly changing the language select sends the language patch", async () => {
		const view = renderSection();
		// The select mirrors the UI locale ("en"), not the stored "pl".
		expect(selectValue(view, "language")).toBe("en");

		fireEvent.change(view.getByTestId("language"), { target: { value: "pl" } });

		await waitFor(() => expect(updateCalls).toHaveLength(1));
		expect(updateCalls[0]).toEqual({ language: "pl" });
	});

	test("a fresh server identity is adopted wholesale (copy, other session, refetch)", () => {
		const view = renderSection();
		fireEvent.change(view.getByTestId("theme"), { target: { value: "dark" } });
		view.rerender(<GeneralPreferencesSection profileId="profile-1" />);
		expect(selectValue(view, "theme")).toBe("dark");

		serverPreferences = makePreferences({ theme: "system", continueWatchingMinutes: 10 });
		view.rerender(<GeneralPreferencesSection profileId="profile-1" />);

		expect(selectValue(view, "theme")).toBe("system");
		expect(selectValue(view, "continue-watching")).toBe("10");
	});

	test("the persistence groups are labelled and the device reset clears only local choices", () => {
		setDetailsViewPreferences("profile-1", { hiddenSections: ["cast"], metaOrder: ["genres", "year", "versions"] });
		const view = renderSection();

		expect(view.getByText(m.settings_profile_preferences_title())).toBeTruthy();
		expect(view.getByText(m.settings_this_device_title())).toBeTruthy();

		act(() => {
			fireEvent.click(view.getByRole("button", { name: m.settings_this_device_reset() }));
		});

		expect(getDetailsViewPreferences("profile-1")).toEqual(DEFAULT_DETAILS_VIEW_PREFERENCES);
		// The device reset never writes server preferences.
		expect(updateCalls).toHaveLength(0);
	});
});
