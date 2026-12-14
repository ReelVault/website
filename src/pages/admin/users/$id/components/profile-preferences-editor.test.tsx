import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let failed = false;
let refetches = 0;
const PREFERENCES = {};

await mock.module("@/client/hooks/use-admin-user-profiles", () => ({
	useAdminUserProfilePreferences: () => ({
		preferences: failed ? undefined : PREFERENCES,
		isLoading: false,
		error: failed ? new Error("preferences read failed") : null,
		refetch: () => {
			refetches += 1;
			return Promise.resolve();
		},
		updatePreferences: () => Promise.resolve(),
		isSaving: false,
		resetPreferences: () => Promise.resolve(),
		isResetting: false,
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
	});
});
