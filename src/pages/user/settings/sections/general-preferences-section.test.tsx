import { afterEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The general-preferences form holds its fields locally until Save, while
 * the immediate-save blocks inside the same form (notification toggles,
 * hidden pages) write through the same preferences hook — each success
 * lands a new preferences identity in the cache. A resync must therefore
 * adopt per field: edited fields keep the user's value, untouched fields
 * follow the server. The language baseline is the locale adopted at sync
 * (the UI locale the select mirrors), not the server-stored language, so
 * saving an unrelated change never persists the device locale as the
 * profile language.
 *
 * The grid is replaced by plain selects bound to the same props the real
 * grid receives; the subject under test is the section's merge and diff
 * logic, not the presentational controls.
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
}));

await mock.module("@/components/theme-provider", () => ({
	useTheme: () => ({
		setTheme: (theme: string) => {
			setThemeCalls.push(theme);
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

function TestCopyPreferencesDialog({ onCopied }: { onCopied?: () => void }) {
	return (
		<button type="button" onClick={() => onCopied?.()}>
			simulate copy
		</button>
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
	CopyPreferencesDialog: TestCopyPreferencesDialog,
}));

const { GeneralPreferencesSection } = await import("./general-preferences-section");

afterEach(() => {
	cleanup();
	serverPreferences = makePreferences();
	updateCalls.length = 0;
	setThemeCalls.length = 0;
});
registerDomSuite(() => mock.restore());

function renderSection() {
	return render(<GeneralPreferencesSection profileId="profile-1" />);
}

function selectValue(view: ReturnType<typeof renderSection>, testId: string): string {
	return (view.getByTestId(testId) as HTMLSelectElement).value;
}

function submitForm(view: ReturnType<typeof renderSection>) {
	const form = view.container.querySelector("form");
	if (!form) throw new Error("preferences form not rendered");
	act(() => {
		fireEvent.submit(form);
	});
}

describe("GeneralPreferencesSection resync merge", () => {
	test("an identity change from an immediate toggle preserves the edited theme and adopts untouched fields", () => {
		const view = renderSection();
		expect(selectValue(view, "theme")).toBe("light");
		expect(selectValue(view, "language")).toBe("en");

		fireEvent.change(view.getByTestId("theme"), { target: { value: "dark" } });
		expect(selectValue(view, "theme")).toBe("dark");

		// Simulate a notification toggle inside the same form saving
		// immediately: the cache identity changes, the server theme is
		// unchanged, and an untouched field moved elsewhere.
		setThemeCalls.length = 0;
		serverPreferences = makePreferences({ mutedNotificationTypes: "library", continueWatchingMinutes: 5 });
		view.rerender(<GeneralPreferencesSection profileId="profile-1" />);

		expect(selectValue(view, "theme")).toBe("dark");
		expect(selectValue(view, "continue-watching")).toBe("5");
		// The resync must not re-apply the server theme over the edit.
		expect(setThemeCalls).not.toContain("light");
	});

	test("saving only the theme sends no language patch when the UI locale diverges from the stored language", async () => {
		const view = renderSection();
		fireEvent.change(view.getByTestId("theme"), { target: { value: "dark" } });

		submitForm(view);

		await waitFor(() => expect(updateCalls).toHaveLength(1));
		expect(updateCalls[0]?.theme).toBe("dark");
		expect("language" in (updateCalls[0] ?? {})).toBe(false);
	});

	test("explicitly changing the language select sends the language patch", async () => {
		const view = renderSection();
		fireEvent.change(view.getByTestId("language"), { target: { value: "pl" } });

		submitForm(view);

		await waitFor(() => expect(updateCalls).toHaveLength(1));
		expect(updateCalls[0]?.language).toBe("pl");
	});

	test("a preferences copy fully adopts the copied values, discarding unsaved edits", () => {
		const view = renderSection();
		fireEvent.change(view.getByTestId("theme"), { target: { value: "dark" } });

		// The copy lands in the cache (identity change, per-field merge
		// would keep the edit), then the dialog signals the copy.
		serverPreferences = makePreferences({ theme: "system", continueWatchingMinutes: 10 });
		view.rerender(<GeneralPreferencesSection profileId="profile-1" />);
		expect(selectValue(view, "theme")).toBe("dark");

		fireEvent.click(view.getByRole("button", { name: "simulate copy" }));

		expect(selectValue(view, "theme")).toBe("system");
		expect(selectValue(view, "continue-watching")).toBe("10");
	});
});
