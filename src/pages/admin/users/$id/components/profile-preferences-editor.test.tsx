import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { EMPTY_PREFERENCES } from "@/types/profile-preferences";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let failed = false;
let refetches = 0;
let saving = false;
let resetting = false;
let updates = 0;
let resets = 0;
const PREFERENCES = {
	...EMPTY_PREFERENCES,
	profileId: "profile-1",
	audioLanguage: null,
	subtitleLanguage: null,
	subtitleFallbackLanguages: null,
};

await mock.module("@/client/hooks/use-admin-user-profiles", () => ({
	useAdminUserProfilePreferences: () => ({
		preferences: failed ? undefined : PREFERENCES,
		isLoading: false,
		error: failed ? new Error("preferences read failed") : null,
		refetch: () => {
			refetches += 1;
			return Promise.resolve();
		},
		updatePreferences: () => {
			updates += 1;
			return Promise.resolve();
		},
		isSaving: saving,
		resetPreferences: () => {
			resets += 1;
			return Promise.resolve();
		},
		isResetting: resetting,
	}),
}));

function GeneralPreferencesGridStub() {
	return <div data-testid="preferences-fields" />;
}
function ProfilePreferenceFieldsStub() {
	return null;
}

await mock.module("@/components/profile-preferences/general-preferences-grid", () => ({
	GeneralPreferencesGrid: GeneralPreferencesGridStub,
}));
await mock.module("@/components/profile-preferences/profile-preference-fields", () => ({
	ProfilePreferenceFields: ProfilePreferenceFieldsStub,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { ProfilePreferencesEditor } = await import("@/pages/admin/users/$id/components/profile-preferences-editor");

afterEach(() => {
	cleanup();
	failed = false;
	refetches = 0;
	saving = false;
	resetting = false;
	updates = 0;
	resets = 0;
});
afterAll(() => mock.restore());
registerDomSuite();

describe("profile preferences editor", () => {
	test("a failed read shows a retryable error instead of the default form", () => {
		failed = true;
		const view = render(<ProfilePreferencesEditor userId="user-1" profileId="profile-1" />);

		expect(view.getByText("Could not fetch this profile's preferences.")).toBeTruthy();
		expect(view.queryByTestId("preferences-fields")).toBeNull();
		expect(view.queryByRole("button", { name: "Save preferences" })).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetches).toBe(1);
	});

	test("a successful read renders the form with Save and Reset", () => {
		const view = render(<ProfilePreferencesEditor userId="user-1" profileId="profile-1" />);

		expect(view.getByTestId("preferences-fields")).toBeTruthy();
		expect(view.getByRole("button", { name: "Save preferences" })).toBeTruthy();
		expect((view.getByRole("button", { name: "Save preferences" }) as HTMLButtonElement).disabled).toBe(true);
	});

	test("while a save is pending, Reset is disabled and a submit sends nothing", () => {
		saving = true;
		const view = render(<ProfilePreferencesEditor userId="user-1" profileId="profile-1" />);

		expect((view.getByRole("button", { name: "Restore defaults" }) as HTMLButtonElement).disabled).toBe(true);

		fireEvent.submit(view.container.querySelector("form") as HTMLElement);
		expect(updates).toBe(0);

		fireEvent.click(view.getByRole("button", { name: "Restore defaults" }));
		expect(resets).toBe(0);
	});

	test("while a reset is pending, Save is disabled", () => {
		resetting = true;
		const view = render(<ProfilePreferencesEditor userId="user-1" profileId="profile-1" />);

		expect((view.getByRole("button", { name: "Save preferences" }) as HTMLButtonElement).disabled).toBe(true);
	});
});
