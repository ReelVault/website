import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** Settings search filters whole sections and always leaves the page navigable. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const router = await import("@tanstack/react-router");
const navigate = mock((_options: { to: string }) => undefined);

await mock.module("@tanstack/react-router", () => ({
	...router,
	useNavigate: () => navigate,
}));

const profilesModule = await import("@/client/hooks/use-profiles");
await mock.module("@/client/hooks/use-profiles", () => ({
	...profilesModule,
	useDeleteProfile: () => ({ mutateAsync: () => Promise.resolve(undefined) }),
}));

const currentProfileModule = await import("@/client/hooks/use-current-profile");
await mock.module("@/client/hooks/use-current-profile", () => ({
	...currentProfileModule,
	useCurrentUser: () => ({ profile: { id: "profile-1", name: "Test Profile" }, isLoading: false }),
}));

function MockSection({ id }: { id: string }) {
	return <div data-testid={id}>{id}</div>;
}
function ProfileSectionMock() {
	return <MockSection id="profile" />;
}
function GeneralSectionMock() {
	return <MockSection id="general" />;
}
function PlaybackSectionMock() {
	return <MockSection id="playback" />;
}
function DangerSectionMock() {
	return <MockSection id="danger" />;
}

const profileInfoModule = await import("@/pages/user/settings/sections/profile-info-section");
await mock.module("@/pages/user/settings/sections/profile-info-section", () => ({
	...profileInfoModule,
	ProfileInfoSection: ProfileSectionMock,
}));

const generalPreferencesModule = await import("@/pages/user/settings/sections/general-preferences-section");
await mock.module("@/pages/user/settings/sections/general-preferences-section", () => ({
	...generalPreferencesModule,
	GeneralPreferencesSection: GeneralSectionMock,
}));

const playbackPreferencesModule = await import("@/pages/user/settings/sections/playback-preferences-section");
await mock.module("@/pages/user/settings/sections/playback-preferences-section", () => ({
	...playbackPreferencesModule,
	PlaybackPreferencesSection: PlaybackSectionMock,
}));

const dangerZoneModule = await import("@/pages/user/settings/sections/danger-zone-section");
await mock.module("@/pages/user/settings/sections/danger-zone-section", () => ({
	...dangerZoneModule,
	DangerZoneSection: DangerSectionMock,
}));

const { default: UserSettingsPage } = await import("@/pages/user/settings/settings-page");

afterEach(() => {
	cleanup();
	navigate.mockClear();
});

afterAll(() => {
	unregisterDom();
});

describe("user settings search UI", () => {
	test("filters sections by translated keywords and restores them", async () => {
		const view = render(<UserSettingsPage />);
		const search = view.getByLabelText(m.user_settings_search_aria());

		fireEvent.keyDown(document, { key: "/" });
		expect(document.activeElement).toBe(search);
		fireEvent.change(search, { target: { value: "audio" } });
		await waitFor(() => expect(view.getByTestId("playback").closest("section")?.hasAttribute("hidden")).toBe(false));
		for (const id of ["profile", "general", "danger"]) {
			expect(view.getByTestId(id).closest("section")?.hasAttribute("hidden")).toBe(true);
		}

		fireEvent.change(search, { target: { value: "" } });
		await waitFor(() => expect(view.getByTestId("profile").closest("section")?.hasAttribute("hidden")).toBe(false));
	});

	test("an empty result keeps the header and offers a clear action", async () => {
		const view = render(<UserSettingsPage />);
		const search = view.getByLabelText(m.user_settings_search_aria());

		fireEvent.keyDown(document, { key: "/" });
		fireEvent.change(search, { target: { value: "zzz-no-setting" } });
		await waitFor(() => expect(view.getByText(m.user_settings_search_empty_title())).toBeTruthy());
		expect(view.getByRole("heading", { name: m.user_profile_page_title() })).toBeTruthy();

		fireEvent.click(view.getAllByRole("button", { name: m.user_settings_search_clear() }).at(-1) as HTMLElement);
		await waitFor(() => expect(view.getByTestId("playback").closest("section")?.hasAttribute("hidden")).toBe(false));
	});

	test("keyboard focus lands on the search input and Escape clears it", () => {
		const view = render(<UserSettingsPage />);
		const search = view.getByLabelText(m.user_settings_search_aria());

		fireEvent.keyDown(document, { key: "/" });
		expect(document.activeElement).toBe(search);

		fireEvent.change(search, { target: { value: "audio" } });
		fireEvent.keyDown(search, { key: "Escape" });
		expect((search as HTMLInputElement).value).toBe("");
	});
});
