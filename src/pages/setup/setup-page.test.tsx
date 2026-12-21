import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** First-run wizard: the profile step follows admin creation and never duplicates a profile. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, screen, waitFor } = await import("@testing-library/react");
const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({ ...router }));

let tokenRequired = false;
const setupStatusModule = await import("@/client/hooks/use-setup-status");
await mock.module("@/client/hooks/use-setup-status", () => ({
	...setupStatusModule,
	useIsSetupRequired: () => ({
		isLoading: false,
		isError: false,
		isRequired: true,
		tokenRequired,
		lanAddresses: [],
		lanEndpoints: [],
		discoveryEnabled: false,
		refetch: () => undefined,
	}),
}));

const setupModule = await import("@/client/hooks/use-setup");
let setupError: Error | null = null;
let createAdminError: Error | null = null;
const createAdmin = mock(() => {
	if (createAdminError) {
		setupError = createAdminError;

		return Promise.reject(createAdminError);
	}
	setupError = null;

	return Promise.resolve({ ok: true });
});
await mock.module("@/client/hooks/use-setup", () => ({
	...setupModule,
	useCreateAdmin: () => ({
		isPending: false,
		isSuccess: false,
		isError: setupError !== null,
		error: setupError,
		reset: () => {
			setupError = null;
		},
		mutateAsync: createAdmin,
	}),
}));

const createProfileCalls: Array<{ name: string }> = [];
let profilePending = false;
const createProfile = mock(async (payload: { name: string }) => {
	createProfileCalls.push(payload);
	profilePending = true;
	await new Promise((resolve) => {
		setTimeout(resolve, 0);
	});
	profilePending = false;

	return { id: "profile-new", ...payload };
});
const updateProfileCalls: Array<{ id: string; data: { name: string } }> = [];
let profileExists = true;
const autoProfile = {
	id: "profile-auto",
	name: "Admin",
	policyId: null,
	avatarUrl: null,
	hasPin: false,
	createdAt: new Date(),
	updatedAt: new Date(),
};
const autoProfiles = [autoProfile];
const noProfiles: typeof autoProfiles = [];
const updateProfile = mock(({ id, data }: { id: string; data: { name: string } }) => {
	updateProfileCalls.push({ id, data });

	return { id, ...data, avatarUrl: null, hasPin: false, createdAt: new Date(), updatedAt: new Date() };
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
	createAdminError = null;
	setupError = null;
	tokenRequired = false;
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

describe("setup restore entry", () => {
	test("shows the restore entry before admin creation and opens the restore dialog", async () => {
		const view = render(<SetupPage />, { wrapper });

		fireEvent.click(view.getByRole("button", { name: m.setup_restore_entry() }));

		await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
		expect(screen.getByText(m.setup_restore_title())).toBeTruthy();
	});
});

describe("setup profile step", () => {
	test("renders the wizard inside the main landmark with a skip link", () => {
		const view = render(<SetupPage />, { wrapper });

		expect(view.getByRole("link", { name: m.common_skip_to_main_content() }).getAttribute("href")).toBe("#main-content");
		expect(view.container.querySelector("main#main-content")).not.toBeNull();
	});

	test("changing step moves focus to the new step heading", async () => {
		const view = render(<SetupPage />, { wrapper });

		fireEvent.change(view.getByLabelText(m.setup_admin_name_label()), { target: { value: "Admin" } });
		fireEvent.change(view.getByLabelText(m.setup_email_address()), { target: { value: "admin@example.com" } });
		fireEvent.change(view.getByLabelText(m.setup_password_label()), { target: { value: "password123" } });
		fireEvent.change(view.getByLabelText(m.setup_repeat_password()), { target: { value: "password123" } });
		fireEvent.click(view.getByRole("button", { name: m.common_next() }));

		await waitFor(() => expect(view.getByText(m.setup_administrator_label())).toBeTruthy());
		const heading = view.getByRole("heading", { level: 2, name: m.setup_step_confirm() });
		expect(document.activeElement).toBe(heading);
	});

	test("the step appears right after admin creation and sends the create payload", async () => {
		const view = render(<SetupPage />, { wrapper });
		await reachProfileStep(view);

		fireEvent.change(view.getByLabelText(m.setup_profile_name_label()), { target: { value: "Alex" } });
		fireEvent.click(view.getByRole("button", { name: m.setup_profile_save() }));

		await waitFor(() => expect(view.getByTestId("plugins")).toBeTruthy());
		expect(createProfileCalls).toEqual([]);
		expect(updateProfileCalls).toEqual([{ id: "profile-auto", data: { name: "Alex" } }]);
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
		expect(createProfileCalls).toEqual([{ name: "Alex" }]);
	});

	test("a double submit or a revisit never creates a duplicate profile", async () => {
		const view = render(<SetupPage />, { wrapper });
		await reachProfileStep(view);

		fireEvent.change(view.getByLabelText(m.setup_profile_name_label()), { target: { value: "Alex" } });
		const createButton = view.getByRole("button", { name: m.setup_profile_save() });
		fireEvent.click(createButton);
		fireEvent.click(createButton);
		await waitFor(() => expect(view.getByTestId("plugins")).toBeTruthy());
		expect(updateProfileCalls).toHaveLength(1);

		fireEvent.click(view.getByRole("button", { name: m.common_back() }));
		await waitFor(() => expect(view.getByText(m.setup_profile_title())).toBeTruthy());
		fireEvent.click(view.getByRole("button", { name: m.setup_profile_save() }));
		await waitFor(() => expect(view.getByTestId("plugins")).toBeTruthy());
		expect(updateProfileCalls).toHaveLength(1);
	});
});

describe("setup server field errors", () => {
	test("a setup-token field error lands on the token step with the inline message", async () => {
		tokenRequired = true;
		const { ReelVaultError } = await import("@reelvault/sdk/client");
		createAdminError = new ReelVaultError(
			400,
			"Bad Request",
			{ code: "validation.invalid_request", details: [{ path: "/setupToken", message: "Invalid setup token" }] },
			"/v1/setup",
		);
		const view = render(<SetupPage />, { wrapper });

		fireEvent.change(view.getByLabelText(m.setup_token_label()), { target: { value: "wrong" } });
		fireEvent.click(view.getByRole("button", { name: m.common_next() }));
		await waitFor(() => expect(view.getByLabelText(m.setup_email_address())).toBeTruthy());

		fireEvent.change(view.getByLabelText(m.setup_admin_name_label()), { target: { value: "Admin" } });
		fireEvent.change(view.getByLabelText(m.setup_email_address()), { target: { value: "admin@example.com" } });
		fireEvent.change(view.getByLabelText(m.setup_password_label()), { target: { value: "password123" } });
		fireEvent.change(view.getByLabelText(m.setup_repeat_password()), { target: { value: "password123" } });
		fireEvent.click(view.getByRole("button", { name: m.common_next() }));
		await waitFor(() => expect(view.getByRole("button", { name: m.app_create_account() })).toBeTruthy());

		fireEvent.click(view.getByRole("button", { name: m.app_create_account() }));
		await waitFor(() => expect(view.getByLabelText(m.setup_token_label())).toBeTruthy());
		expect(view.getByText("Invalid setup token")).toBeTruthy();
		expect(view.queryByText(m.setup_failed_to_configure())).toBeNull();
	});

	test("the real auth.setup_token_invalid refusal returns to the token step with a translated message", async () => {
		tokenRequired = true;
		const { ReelVaultError } = await import("@reelvault/sdk/client");
		createAdminError = new ReelVaultError(403, "Forbidden", { code: "auth.setup_token_invalid" }, "/v1/setup");
		const view = render(<SetupPage />, { wrapper });

		fireEvent.change(view.getByLabelText(m.setup_token_label()), { target: { value: "wrong" } });
		fireEvent.click(view.getByRole("button", { name: m.common_next() }));
		await waitFor(() => expect(view.getByLabelText(m.setup_email_address())).toBeTruthy());
		fireEvent.change(view.getByLabelText(m.setup_admin_name_label()), { target: { value: "Admin" } });
		fireEvent.change(view.getByLabelText(m.setup_email_address()), { target: { value: "admin@example.com" } });
		fireEvent.change(view.getByLabelText(m.setup_password_label()), { target: { value: "password123" } });
		fireEvent.change(view.getByLabelText(m.setup_repeat_password()), { target: { value: "password123" } });
		fireEvent.click(view.getByRole("button", { name: m.common_next() }));
		await waitFor(() => expect(view.getByRole("button", { name: m.app_create_account() })).toBeTruthy());
		fireEvent.click(view.getByRole("button", { name: m.app_create_account() }));
		await waitFor(() => expect(view.getByLabelText(m.setup_token_label())).toBeTruthy());

		await waitFor(() => expect(view.getByText(m.auth_setup_token_invalid())).toBeTruthy());
		expect(view.queryByText(m.forbidden())).toBeNull();
		expect(view.getByText(m.setup_failed_to_configure())).toBeTruthy();
	});

	test("a mapped setup field that is not rendered on the current step keeps the generic banner", async () => {
		tokenRequired = true;
		const { ReelVaultError } = await import("@reelvault/sdk/client");
		createAdminError = new ReelVaultError(
			400,
			"Bad Request",
			{
				code: "validation.invalid_request",
				details: [
					{ path: "/setupToken", message: "Invalid setup token" },
					{ path: "/email", message: "Invalid email format" },
				],
			},
			"/v1/setup",
		);
		const view = render(<SetupPage />, { wrapper });

		fireEvent.change(view.getByLabelText(m.setup_token_label()), { target: { value: "wrong" } });
		fireEvent.click(view.getByRole("button", { name: m.common_next() }));
		await waitFor(() => expect(view.getByLabelText(m.setup_email_address())).toBeTruthy());
		fireEvent.change(view.getByLabelText(m.setup_admin_name_label()), { target: { value: "Admin" } });
		fireEvent.change(view.getByLabelText(m.setup_email_address()), { target: { value: "admin@example.com" } });
		fireEvent.change(view.getByLabelText(m.setup_password_label()), { target: { value: "password123" } });
		fireEvent.change(view.getByLabelText(m.setup_repeat_password()), { target: { value: "password123" } });
		fireEvent.click(view.getByRole("button", { name: m.common_next() }));
		await waitFor(() => expect(view.getByRole("button", { name: m.app_create_account() })).toBeTruthy());
		fireEvent.click(view.getByRole("button", { name: m.app_create_account() }));
		await waitFor(() => expect(view.getByLabelText(m.setup_token_label())).toBeTruthy());

		// Both errors are mapped fields, but /email is not rendered on the token step.
		expect(view.getByText(m.setup_failed_to_configure())).toBeTruthy();
	});

	test("an account field error lands on the account step with the inline message", async () => {
		const { ReelVaultError } = await import("@reelvault/sdk/client");
		createAdminError = new ReelVaultError(
			400,
			"Bad Request",
			{ code: "validation.invalid_request", details: [{ path: "/email", message: "Invalid email format" }] },
			"/v1/setup",
		);
		const view = render(<SetupPage />, { wrapper });

		fireEvent.change(view.getByLabelText(m.setup_admin_name_label()), { target: { value: "Admin" } });
		fireEvent.change(view.getByLabelText(m.setup_email_address()), { target: { value: "admin@example.com" } });
		fireEvent.change(view.getByLabelText(m.setup_password_label()), { target: { value: "password123" } });
		fireEvent.change(view.getByLabelText(m.setup_repeat_password()), { target: { value: "password123" } });
		fireEvent.click(view.getByRole("button", { name: m.common_next() }));
		await waitFor(() => expect(view.getByRole("button", { name: m.app_create_account() })).toBeTruthy());

		fireEvent.click(view.getByRole("button", { name: m.app_create_account() }));
		await waitFor(() => expect(view.getByText("Invalid email format")).toBeTruthy());
		expect(view.getByLabelText(m.setup_email_address())).toBeTruthy();
		expect(view.queryByText(m.setup_failed_to_configure())).toBeNull();
	});

	test("a malformed email is rejected on the account step before submitting", async () => {
		const view = render(<SetupPage />, { wrapper });

		fireEvent.change(view.getByLabelText(m.setup_admin_name_label()), { target: { value: "Admin" } });
		fireEvent.change(view.getByLabelText(m.setup_email_address()), { target: { value: "admin@example" } });
		fireEvent.change(view.getByLabelText(m.setup_password_label()), { target: { value: "password123" } });
		fireEvent.change(view.getByLabelText(m.setup_repeat_password()), { target: { value: "password123" } });
		fireEvent.click(view.getByRole("button", { name: m.common_next() }));

		expect(await view.findByText(m.form_validation_email())).toBeTruthy();
		expect(view.queryByText(m.setup_administrator_label())).toBeNull();
	});

	test("a remote setup refusal explains the loopback/token rule instead of a generic Forbidden", async () => {
		const { ReelVaultError } = await import("@reelvault/sdk/client");
		createAdminError = new ReelVaultError(403, "Forbidden", { code: "setup.remote_not_allowed" }, "/v1/setup");
		const view = render(<SetupPage />, { wrapper });

		fireEvent.change(view.getByLabelText(m.setup_admin_name_label()), { target: { value: "Admin" } });
		fireEvent.change(view.getByLabelText(m.setup_email_address()), { target: { value: "admin@example.com" } });
		fireEvent.change(view.getByLabelText(m.setup_password_label()), { target: { value: "password123" } });
		fireEvent.change(view.getByLabelText(m.setup_repeat_password()), { target: { value: "password123" } });
		fireEvent.click(view.getByRole("button", { name: m.common_next() }));
		await waitFor(() => expect(view.getByRole("button", { name: m.app_create_account() })).toBeTruthy());

		fireEvent.click(view.getByRole("button", { name: m.app_create_account() }));
		await waitFor(() => expect(createAdmin).toHaveBeenCalledTimes(1));
		// React Query re-renders the page when the mutation settles; the mocked
		// hook is a plain object, so force one render to observe the same state.
		view.rerender(<SetupPage />);
		await waitFor(() => expect(view.getByText(m.setup_remote_not_allowed())).toBeTruthy());
		expect(view.queryByText(m.forbidden())).toBeNull();
	});
});
