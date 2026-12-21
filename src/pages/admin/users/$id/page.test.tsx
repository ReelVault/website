import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * Banning or creating a profile invalidates these reads: when the refetch
 * fails, the full error screen must not be stacked over the still-working
 * profile list — it belongs only to a read that never delivered data.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

interface FakeProfile {
	id: string;
	name: string;
}

let fullData: { user: { id: string }; profiles: FakeProfile[] } | undefined;
let fullError: Error | null = null;
let profilesError: Error | null = null;
let profilesHasData = true;
let fallbackProfiles: FakeProfile[] = [];
let fallbackProfilesOptions: { enabled?: boolean } | undefined;
let fallbackUserOptions: { enabled?: boolean } | undefined;

await mockRouter({
	useNavigate: () => () => Promise.resolve(),
	useParams: () => ({ id: "user-1" }),
});

await mock.module("@/client/hooks/use-admin-users", () => ({
	useAdminUserFull: () => ({
		data: fullData,
		isLoading: false,
		isError: fullError !== null,
		error: fullError,
		refetch: () => Promise.resolve(),
	}),
}));
await mock.module("@/client/hooks/use-admin-user-profiles", () => ({
	useAdminUserProfiles: (_userId: string, options?: { enabled?: boolean }) => {
		fallbackProfilesOptions = options;

		return {
			profiles: fallbackProfiles,
			hasData: profilesHasData,
			error: profilesError,
			refetch: () => Promise.resolve(),
			updateProfile: () => Promise.resolve(),
			deleteProfile: () => Promise.resolve(),
			isSaving: false,
			isDeleting: false,
		};
	},
}));
await mock.module("@/client/hooks/use-admin-user", () => ({
	useAdminUser: (_userId: string, options?: { enabled?: boolean }) => {
		fallbackUserOptions = options;

		return { user: undefined, updateUser: () => Promise.resolve(), isUpdating: false };
	},
	useAdminDeleteUser: () => ({ mutateAsync: () => Promise.resolve(), isPending: false }),
}));
await mock.module("@/pages/admin/users/$id/sections/user-account-header", () => ({ UserAccountHeader: () => null }));
await mock.module("@/pages/admin/users/$id/sections/user-management-card", () => ({ UserManagementCard: () => null }));
await mock.module("@/pages/admin/users/$id/sections/user-sessions-section", () => ({ UserSessionsSection: () => null }));
function ProfileCardMock({ profile }: { profile: FakeProfile }) {
	return <div>{profile.name}</div>;
}

await mock.module("@/pages/admin/users/$id/components/profile-card", () => ({
	ProfileCard: ProfileCardMock,
}));
await mock.module("@/pages/admin/users/components/ban-user-dialog", () => ({ BanUserDialog: () => null }));

const { default: AdminUserProfilesPage } = await import("@/pages/admin/users/$id/page");

afterEach(() => {
	cleanup();
	fullData = undefined;
	fullError = null;
	profilesError = null;
	profilesHasData = true;
	fallbackProfiles = [];
	fallbackProfilesOptions = undefined;
	fallbackUserOptions = undefined;
});
registerDomSuite(() => mock.restore());

const PROFILE_ERROR = "Could not fetch this account's profiles.";

describe("admin user profiles page error gate", () => {
	test("a failed profiles refetch with cached data keeps the profile list", () => {
		fullData = { user: { id: "user-1" }, profiles: [{ id: "profile-1", name: "Main profile" }] };
		profilesError = new Error("refetch failed");
		const view = render(<AdminUserProfilesPage />);

		expect(view.getByText("Main profile")).toBeTruthy();
		expect(view.queryByText(PROFILE_ERROR)).toBeNull();
	});

	test("an empty cached list with a failed refetch keeps the empty state", () => {
		fullData = { user: { id: "user-1" }, profiles: [] };
		profilesError = new Error("refetch failed");
		const view = render(<AdminUserProfilesPage />);

		expect(view.getByText("This account has no profiles")).toBeTruthy();
		expect(view.queryByText(PROFILE_ERROR)).toBeNull();
	});

	test("a failed read without any cached data shows the full error state", () => {
		fullError = new Error("load failed");
		profilesHasData = false;
		const view = render(<AdminUserProfilesPage />);

		expect(view.getByText(PROFILE_ERROR)).toBeTruthy();
		expect(view.queryByText("This account has no profiles")).toBeNull();
	});

	test("the full composite read keeps the duplicate user and profiles fallback reads disabled", () => {
		fullData = { user: { id: "user-1" }, profiles: [{ id: "profile-1", name: "Main profile" }] };
		const view = render(<AdminUserProfilesPage />);

		expect(view.getByText("Main profile")).toBeTruthy();
		expect(fallbackProfilesOptions).toEqual({ enabled: false });
		expect(fallbackUserOptions).toEqual({ enabled: false });
	});

	test("a failed composite read without data enables the fallback reads and still renders cached fallback profiles", () => {
		fullError = new Error("composite failed");
		fallbackProfiles = [{ id: "profile-fallback", name: "Fallback profile" }];
		const view = render(<AdminUserProfilesPage />);

		expect(fallbackProfilesOptions).toEqual({ enabled: true });
		expect(fallbackUserOptions).toEqual({ enabled: true });
		expect(view.getByText("Fallback profile")).toBeTruthy();
		expect(view.queryByText(PROFILE_ERROR)).toBeNull();
	});
});
