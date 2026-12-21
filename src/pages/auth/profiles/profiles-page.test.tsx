import { afterEach, describe, expect, mock, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";
import type { ReactNode } from "react";

import { detach } from "@/lib/detach";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { currentProfileState, SWITCH_LOCKED_PROFILE, UNRESTRICTED_PROFILE } from "@/test-utils/current-profile-state";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

const ADD_PROFILE_LINK = /Add profile/;

/**
 * The "Who's watching" picker lists each profile by its name. Choosing a profile switches to it and returns to the
 * page the user came from (the dashboard by default). The add tile opens the create-profile page and keeps that same
 * return target, so the new profile can be chosen without losing the place.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the page.
ensureDom();

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

interface ProfileFixture {
	id: string;
	name: string;
	avatarUrl: string | null;
	hasPin: boolean;
	policyId?: string | null;
}

let profiles: ProfileFixture[] = [];
const searchState: { redirect?: string } = {};
const push = mock((_path: string) => undefined);
const switchProfile = mock((_input: { profileId: string; pin?: string }) => Promise.resolve());
let switchIsError = false;
const resetSwitchProfile = mock(() => undefined);

const router = await import("@tanstack/react-router");

function Link({ to, search, ...rest }: { to: string; search?: Record<string, string>; children?: ReactNode; className?: string }) {
	const query = new URLSearchParams(search ?? {}).toString();

	return <a href={query ? `${to}?${query}` : to} {...rest} />;
}

function SimpleAnimation({ children, className }: { children?: ReactNode; className?: string }) {
	return <div className={className}>{children}</div>;
}

await mock.module("@tanstack/react-router", () => ({
	...router,
	Link,
	useSearch: () => ({ ...searchState }),
	useRouter: () => ({ history: { push }, invalidate: () => Promise.resolve() }),
}));

const profileHooksModule = await import("@/client/hooks/use-profiles");

let profilesError: Error | null = null;
let profilesHasData = true;

await mock.module("@/client/hooks/use-profiles", () => ({
	...profileHooksModule,
	useProfiles: () => ({
		profiles,
		isLoading: false,
		error: profilesError,
		hasData: profilesHasData,
		refetch: () => Promise.resolve(),
	}),
	useProfilePolicies: () => ({ policies: [{ id: "policy-kids", name: "Junior" }], isLoading: false }),
	useSwitchProfile: () => ({
		mutateAsync: switchProfile,
		isPending: false,
		isError: switchIsError,
		error: switchIsError ? new Error("switch failed") : null,
		reset: resetSwitchProfile,
	}),
}));

const currentProfileHooksModule = await import("@/client/hooks/use-current-profile");

await mock.module("@/client/hooks/use-current-profile", () => ({
	...currentProfileHooksModule,
	useCurrentUser: () => ({
		profile: currentProfileState.profile,
		isLoading: false,
		isFetching: false,
		isError: false,
		error: null,
		refetch: () => Promise.resolve(),
	}),
}));

// The entrance animation waits for an intersection observer that this DOM environment does not run.
await mock.module("@/components/simple-animation", () => ({
	SimpleAnimation,
}));

interface PinModalProps {
	profile: { id: string; name: string } | null;
	isOpen: boolean;
	onSuccess: () => void;
}

/** Base UI portals need layout effects that other test files can disable; this stub keeps the handoff observable. */
function PinModalStub({ profile, isOpen, onSuccess }: PinModalProps) {
	const { mutateAsync } = profileHooksModule.useSwitchProfile();
	if (!(profile && isOpen)) return null;

	return (
		<div>
			<span>PIN prompt for {profile.name}</span>
			<button
				type="button"
				onClick={() =>
					detach(async () => {
						await mutateAsync({ profileId: profile.id, pin: "1234" });
						onSuccess();
					})
				}
			>
				Unlock
			</button>
		</div>
	);
}

await mock.module("@/pages/auth/profiles/components/pin-verification.modal", () => ({
	PinVerificationModal: PinModalStub,
}));

// Another test file replaces AppErrorState with an icon-only stub; keep the title
// visible here so the translated switch refusals can be asserted.
function AppErrorStateStub({ title }: { title?: string }) {
	return <div>{title}</div>;
}

const appStatesModule = await import("@/components/app-states");

await mock.module("@/components/app-states", () => ({
	...appStatesModule,
	AppErrorState: AppErrorStateStub,
}));

const { default: ProfilesSelectionPage } = await import("@/pages/auth/profiles/profiles-page");

const ANNA: ProfileFixture = { id: "profile-anna", name: "Anna", avatarUrl: null, hasPin: false };
const MAX: ProfileFixture = { id: "profile-max", name: "Max", avatarUrl: null, hasPin: false };
const ANNA_WITH_PIN: ProfileFixture = { ...ANNA, hasPin: true };
const KIDS: ProfileFixture = { id: "profile-kids", name: "Kids", avatarUrl: null, hasPin: true, policyId: "policy-kids" };
const KIDS_WITHOUT_PIN: ProfileFixture = {
	id: "profile-kids-2",
	name: "Little Max",
	avatarUrl: null,
	hasPin: false,
	policyId: "policy-kids",
};
const ANNA_BUTTON = /Anna/;
const MAX_BUTTON = /Max/;
const KIDS_BUTTON = /Kids/;
const LITTLE_MAX_BUTTON = /Little Max/;
const PIN_MARKER = "PIN prompt for Anna";
const PIN_REQUIRED_MESSAGE = "Set a PIN on the profile you are switching to before leaving this profile.";
const GENERIC_SWITCH_ERROR = "Could not open the profile";

function renderPicker() {
	return render(<ProfilesSelectionPage />);
}

// The switch runs after an awaited mutation, so the test lets the pending promise settle before it checks the route.
async function settle() {
	await act(async () => {
		await new Promise((resolve) => {
			setTimeout(resolve, 0);
		});
	});
}

afterEach(() => {
	cleanup();
	profiles = [];
	profilesError = null;
	profilesHasData = true;
	currentProfileState.profile = null;
	searchState.redirect = undefined;
	push.mockClear();
	switchProfile.mockReset();
	switchProfile.mockImplementation(() => Promise.resolve());
	switchIsError = false;
	resetSwitchProfile.mockClear();
});

registerDomSuite(() => {
	mock.restore();
});

describe("profile picker", () => {
	test("lists each profile by its name", () => {
		profiles = [ANNA, MAX];

		const view = renderPicker();

		expect(view.getByRole("button", { name: ANNA_BUTTON })).toBeTruthy();
		expect(view.getByRole("button", { name: MAX_BUTTON })).toBeTruthy();
	});

	test("a failed refetch keeps the cached profiles selectable instead of the full error screen", async () => {
		profiles = [ANNA, MAX];
		profilesError = new Error("profiles refetch failed");
		profilesHasData = true;

		const view = renderPicker();

		expect(view.getByRole("button", { name: ANNA_BUTTON })).toBeTruthy();
		expect(view.getByRole("button", { name: MAX_BUTTON })).toBeTruthy();
		expect(view.queryByText("Could not fetch profiles")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: ANNA_BUTTON }));
		await settle();
		expect(switchProfile.mock.calls[0]?.[0]).toEqual({ profileId: "profile-anna" });
	});

	test("a failed read with no known profiles shows the full error screen with a retry", () => {
		profiles = [];
		profilesError = new Error("profiles read failed");
		profilesHasData = false;

		const view = renderPicker();

		expect(view.getByText("Could not fetch profiles")).toBeTruthy();
		expect(view.queryByRole("button", { name: ANNA_BUTTON })).toBeNull();
	});

	test("the add tile is a link to the create-profile page", () => {
		const view = renderPicker();

		expect(view.getByRole("link", { name: ADD_PROFILE_LINK }).getAttribute("href")).toBe("/auth/create-profile");
	});

	test("the add tile keeps the redirect target", () => {
		searchState.redirect = "/movies/1";

		const view = renderPicker();

		expect(view.getByText("Add profile").closest("a")?.getAttribute("href")).toBe("/auth/create-profile?redirect=%2Fmovies%2F1");
	});

	test("choosing a profile switches to it and returns to the dashboard", async () => {
		profiles = [ANNA, MAX];

		const view = renderPicker();
		fireEvent.click(view.getByRole("button", { name: ANNA_BUTTON }));
		await settle();

		expect(switchProfile.mock.calls[0]?.[0]).toEqual({ profileId: "profile-anna" });
		expect(push.mock.calls[0]?.[0]).toBe("/dashboard");
	});

	test("choosing a profile returns to the redirect target", async () => {
		profiles = [MAX];
		searchState.redirect = "/series/9";

		const view = renderPicker();
		fireEvent.click(view.getByRole("button", { name: MAX_BUTTON }));
		await settle();

		expect(push.mock.calls[0]?.[0]).toBe("/series/9");
	});

	test("shows the policy name only on profiles that have a policy", () => {
		profiles = [ANNA, KIDS];

		const view = renderPicker();

		expect(view.getByRole("button", { name: KIDS_BUTTON }).textContent).toContain("Junior");
		expect(view.getByRole("button", { name: ANNA_BUTTON }).textContent).not.toContain("Junior");
	});

	test("a profile without a policy switches without a PIN prompt", async () => {
		profiles = [ANNA, MAX];
		currentProfileState.profile = UNRESTRICTED_PROFILE;

		const view = renderPicker();
		fireEvent.click(view.getByRole("button", { name: ANNA_BUTTON }));
		await settle();

		expect(switchProfile.mock.calls[0]?.[0]).toEqual({ profileId: "profile-anna" });
		expect(view.queryByText(PIN_MARKER)).toBeNull();
	});

	test("leaving a switch-locked profile asks for the target PIN and switches with it", async () => {
		profiles = [KIDS, ANNA_WITH_PIN];
		currentProfileState.profile = SWITCH_LOCKED_PROFILE;

		const view = renderPicker();
		fireEvent.click(view.getByRole("button", { name: ANNA_BUTTON }));
		await settle();

		expect(switchProfile).not.toHaveBeenCalled();
		expect(view.getByText(PIN_MARKER)).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Unlock" }));
		await settle();

		expect(switchProfile.mock.calls[0]?.[0]).toEqual({ profileId: "profile-anna", pin: "1234" });
	});

	test("a target on the same policy uses the normal switch without the extra lock", async () => {
		profiles = [KIDS, KIDS_WITHOUT_PIN];
		currentProfileState.profile = SWITCH_LOCKED_PROFILE;

		const view = renderPicker();
		fireEvent.click(view.getByRole("button", { name: LITTLE_MAX_BUTTON }));
		await settle();

		expect(switchProfile.mock.calls[0]?.[0]).toEqual({ profileId: "profile-kids-2" });
		expect(view.queryByText(PIN_MARKER)).toBeNull();
	});

	test("a switch-locked profile cannot switch to a target without a PIN", () => {
		profiles = [KIDS, ANNA];
		currentProfileState.profile = SWITCH_LOCKED_PROFILE;

		const view = renderPicker();
		fireEvent.click(view.getByRole("button", { name: ANNA_BUTTON }));

		expect(view.getByText(PIN_REQUIRED_MESSAGE)).toBeTruthy();
		expect(switchProfile).not.toHaveBeenCalled();
	});

	test("a switch_locked refusal asks for the target PIN", async () => {
		profiles = [ANNA_WITH_PIN];
		switchProfile.mockRejectedValueOnce(new ReelVaultError(403, "Forbidden", { code: "profile.switch_locked" }, "/v1/me/sessions/current"));

		const view = renderPicker();
		fireEvent.click(view.getByRole("button", { name: ANNA_BUTTON }));
		await settle();

		expect(view.getByText(PIN_MARKER)).toBeTruthy();
	});

	test("a pin_required refusal shows a translated message", async () => {
		profiles = [ANNA];
		switchProfile.mockRejectedValueOnce(new ReelVaultError(403, "Forbidden", { code: "profile.pin_required" }, "/v1/me/sessions/current"));

		const view = renderPicker();
		fireEvent.click(view.getByRole("button", { name: ANNA_BUTTON }));
		await settle();

		expect(view.getByText(PIN_REQUIRED_MESSAGE)).toBeTruthy();
	});

	test("a pin_required refusal does not also show the generic mutation error", async () => {
		profiles = [ANNA];
		switchIsError = true;
		switchProfile.mockRejectedValueOnce(new ReelVaultError(403, "Forbidden", { code: "profile.pin_required" }, "/v1/me/sessions/current"));

		const view = renderPicker();
		fireEvent.click(view.getByRole("button", { name: ANNA_BUTTON }));
		await settle();

		expect(view.getByText(PIN_REQUIRED_MESSAGE)).toBeTruthy();
		expect(view.queryByText(GENERIC_SWITCH_ERROR)).toBeNull();
		expect(resetSwitchProfile.mock.calls.length).toBeGreaterThanOrEqual(1);
	});

	test("a locked-out target without a PIN clears the stale generic error", async () => {
		profiles = [KIDS, ANNA];
		currentProfileState.profile = SWITCH_LOCKED_PROFILE;
		switchIsError = true;

		const view = renderPicker();
		fireEvent.click(view.getByRole("button", { name: ANNA_BUTTON }));
		await settle();

		expect(view.getByText(PIN_REQUIRED_MESSAGE)).toBeTruthy();
		expect(view.queryByText(GENERIC_SWITCH_ERROR)).toBeNull();
		expect(switchProfile).not.toHaveBeenCalled();
		expect(resetSwitchProfile.mock.calls.length).toBeGreaterThanOrEqual(1);
	});
});
