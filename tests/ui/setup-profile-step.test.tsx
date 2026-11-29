import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** First-run wizard: the profile step follows admin creation and never duplicates a profile. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({ ...router }));

const setupStatusModule = await import("@/client/hooks/use-setup-status");
await mock.module("@/client/hooks/use-setup-status", () => ({
	...setupStatusModule,
	useIsSetupRequired: () => ({ isLoading: false, isError: false, isRequired: true, tokenRequired: false, refetch: () => undefined }),
}));

const setupModule = await import("@/client/hooks/use-setup");
const createAdmin = mock(() => Promise.resolve({ ok: true }));
await mock.module("@/client/hooks/use-setup", () => ({
	...setupModule,
	useCreateAdmin: () => ({
		isPending: false,
		isSuccess: false,
		isError: false,
		error: null,
		reset: () => undefined,
		mutateAsync: createAdmin,
	}),
}));

const createProfileCalls: Array<{ name: string; kids?: boolean }> = [];
let profilePending = false;
const createProfile = mock(async (payload: { name: string; kids?: boolean }) => {
	createProfileCalls.push(payload);
	profilePending = true;
	await new Promise((resolve) => {
		setTimeout(resolve, 0);
	});
	profilePending = false;

	return { id: "profile-new", ...payload };
});
const updateProfileCalls: Array<{ id: string; data: { name: string; kids?: boolean } }> = [];
let profileExists = true;
const autoProfile = {
	id: "profile-auto",
	name: "Admin",
	kids: false,
	avatarUrl: null,
	pin: null,
	createdAt: new Date(),
	updatedAt: new Date(),
};
const autoProfiles = [autoProfile];
const noProfiles: typeof autoProfiles = [];
const updateProfile = mock(({ id, data }: { id: string; data: { name: string; kids?: boolean } }) => {
	updateProfileCalls.push({ id, data });

	return { id, ...data, avatarUrl: null, pin: null, createdAt: new Date(), updatedAt: new Date() };
});
const profilesModule = await import("@/client/hooks/use-profiles");
await mock.module("@/client/hooks/use-profiles", () => ({
	...profilesModule,
	profilesQueryOptions: () => ({
		queryKey: ["profiles", "setup-test"],
		queryFn: () => Promise.resolve(profileExists ? autoProfiles : noProfiles),
		staleTime: 0,
	}),
	useCreateProfile: () => ({ isPending: profilePending, isError: false, error: null, mutateAsync: createProfile }),
	useUpdateProfile: () => ({ isPending: false, isError: false, error: null, mutateAsync: updateProfile }),
	useProfiles: () => ({
		profiles: profileExists ? autoProfiles : noProfiles,
		isLoading: false,
	}),
}));

function MockStep({ id }: { id: string }) {
	return <div data-testid={id}>{id}</div>;
}
function PluginsMock() {
	return <MockStep id="plugins" />;
}
function LibrariesMock() {
	return <MockStep id="libraries" />;
}
function SuccessMock() {
	return <MockStep id="success" />;
}

const pluginsModule = await import("@/pages/setup/components/setup-step-plugins");
await mock.module("@/pages/setup/components/setup-step-plugins", () => ({ ...pluginsModule, SetupStepPlugins: PluginsMock }));
const librariesModule = await import("@/pages/setup/components/setup-step-libraries");
await mock.module("@/pages/setup/components/setup-step-libraries", () => ({ ...librariesModule, SetupStepLibraries: LibrariesMock }));
const successModule = await import("@/pages/setup/components/setup-step-success");
await mock.module("@/pages/setup/components/setup-step-success", () => ({ ...successModule, SetupStepSuccess: SuccessMock }));

const { default: SetupPage } = await import("@/pages/setup/setup-page");

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

type View = ReturnType<typeof render>;

async function reachProfileStep(view: View): Promise<void> {
	fireEvent.change(view.getByLabelText(m.setup_admin_name_label()), { target: { value: "Admin" } });
	fireEvent.change(view.getByLabelText(m.setup_email_address()), { target: { value: "admin@example.com" } });
	fireEvent.change(view.getByLabelText(m.setup_password_label()), { target: { value: "password123" } });
	fireEvent.change(view.getByLabelText(m.setup_repeat_password()), { target: { value: "password123" } });
	fireEvent.click(view.getByRole("button", { name: m.common_next() }));

	await waitFor(() => expect(view.getByText(m.setup_administrator_label())).toBeTruthy());
	fireEvent.click(view.getByRole("button", { name: m.app_create_account() }));
	await waitFor(() => expect(view.getByText(m.setup_profile_title())).toBeTruthy());
}

afterEach(() => {
	cleanup();
	createAdmin.mockClear();
	createProfile.mockClear();
	updateProfile.mockClear();
	createProfileCalls.length = 0;
	updateProfileCalls.length = 0;
	profilePending = false;
	profileExists = true;
	window.sessionStorage.clear();
});

afterAll(() => {
	unregisterDom();
});

describe("setup profile step", () => {
	test("the step appears right after admin creation and sends the create payload", async () => {
		const view = render(<SetupPage />, { wrapper });
		await reachProfileStep(view);

		fireEvent.change(view.getByLabelText(m.setup_profile_name_label()), { target: { value: "Alex" } });
		fireEvent.click(view.getByRole("switch"));
		fireEvent.click(view.getByRole("button", { name: m.setup_profile_create() }));

		await waitFor(() => expect(view.getByTestId("plugins")).toBeTruthy());
		expect(createProfileCalls).toEqual([]);
		expect(updateProfileCalls).toEqual([{ id: "profile-auto", data: { name: "Alex", kids: true } }]);
	});

	test("skipping the step proceeds without creating a profile", async () => {
		const view = render(<SetupPage />, { wrapper });
		await reachProfileStep(view);

		fireEvent.click(view.getByRole("button", { name: m.setup_profile_skip() }));
		await waitFor(() => expect(view.getByTestId("plugins")).toBeTruthy());
		expect(createProfileCalls).toEqual([]);
		expect(updateProfileCalls).toEqual([]);
	});

	test("creates a profile only when the account has none yet", async () => {
		profileExists = false;
		const view = render(<SetupPage />, { wrapper });
		await reachProfileStep(view);

		fireEvent.change(view.getByLabelText(m.setup_profile_name_label()), { target: { value: "Alex" } });
		fireEvent.click(view.getByRole("button", { name: m.setup_profile_create() }));

		await waitFor(() => expect(view.getByTestId("plugins")).toBeTruthy());
		expect(updateProfileCalls).toEqual([]);
		expect(createProfileCalls).toEqual([{ name: "Alex", kids: false }]);
	});

	test("a double submit or a revisit never creates a duplicate profile", async () => {
		const view = render(<SetupPage />, { wrapper });
		await reachProfileStep(view);

		fireEvent.change(view.getByLabelText(m.setup_profile_name_label()), { target: { value: "Alex" } });
		const createButton = view.getByRole("button", { name: m.setup_profile_create() });
		fireEvent.click(createButton);
		fireEvent.click(createButton);
		await waitFor(() => expect(view.getByTestId("plugins")).toBeTruthy());
		expect(updateProfileCalls).toHaveLength(1);

		fireEvent.click(view.getByRole("button", { name: m.common_back() }));
		await waitFor(() => expect(view.getByText(m.setup_profile_title())).toBeTruthy());
		fireEvent.click(view.getByRole("button", { name: m.setup_profile_create() }));
		await waitFor(() => expect(view.getByTestId("plugins")).toBeTruthy());
		expect(updateProfileCalls).toHaveLength(1);
	});
});
