import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * The self-service create form owns the kids flag value that reaches the create
 * mutation. The toggle is a shared control, so this covers the payload shape
 * every kids form sends.
 */

ensureDom();

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

const createProfile = mock((_input: { name: string; kids?: boolean }) => Promise.resolve());
const navigate = mock((_input: { to: string }) => Promise.resolve());

const router = await import("@tanstack/react-router");

function Link({ to, children, ...rest }: { to: string; children?: ReactNode; search?: Record<string, string> }) {
	return (
		<a href={to} {...rest}>
			{children}
		</a>
	);
}

await mock.module("@tanstack/react-router", () => ({
	...router,
	Link,
	useNavigate: () => navigate,
	useSearch: () => ({}),
}));

const profileHooksModule = await import("@/client/hooks/use-profiles");

await mock.module("@/client/hooks/use-profiles", () => ({
	...profileHooksModule,
	useCreateProfile: () => ({ mutateAsync: createProfile, isPending: false }),
	useProfiles: () => ({ profiles: [], isLoading: false, error: null, refetch: () => Promise.resolve() }),
}));

function ProfileAvatarPreviewStub() {
	return <div>avatar preview</div>;
}

function ProfileAvatarSelectorStub() {
	return <div>avatar selector</div>;
}

// Typing into a controlled input is unreliable once another test file has
// loaded Base UI before this suite installs a DOM; a button supplies the name.
function ProfileFormInputsStub({ onNameChange }: { onNameChange: (name: string) => void }) {
	return (
		<button type="button" onClick={() => onNameChange("Little Anna")}>
			Set name
		</button>
	);
}

await mock.module("@/pages/auth/profiles/components/profile-avatar-preview", () => ({
	ProfileAvatarPreview: ProfileAvatarPreviewStub,
}));

await mock.module("@/pages/auth/profiles/components/profile-avatar-selector", () => ({
	ProfileAvatarSelector: ProfileAvatarSelectorStub,
}));

await mock.module("@/pages/auth/profiles/components/profile-form-inputs", () => ({
	ProfileFormInputs: ProfileFormInputsStub,
}));

const { default: CreateProfilePage } = await import("@/pages/auth/create-profile/create-profile-page");

async function settle() {
	await act(async () => {
		await new Promise((resolve) => {
			setTimeout(resolve, 0);
		});
	});
}

afterEach(() => {
	cleanup();
	createProfile.mockClear();
	navigate.mockClear();
});

afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("create-profile kids flag", () => {
	test("sends kids: false when the toggle stays off", async () => {
		const view = render(<CreateProfilePage />);
		fireEvent.click(view.getByRole("button", { name: "Set name" }));
		fireEvent.click(view.getByRole("button", { name: "Save profile" }));
		await settle();

		expect(createProfile.mock.calls[0]?.[0].kids).toBe(false);
	});

	test("sends kids: true after the toggle is switched on", async () => {
		const view = render(<CreateProfilePage />);
		fireEvent.click(view.getByRole("button", { name: "Set name" }));
		fireEvent.click(view.getByRole("switch"));
		fireEvent.click(view.getByRole("button", { name: "Save profile" }));
		await settle();

		expect(createProfile.mock.calls[0]?.[0]).toMatchObject({ name: "Little Anna", kids: true });
	});
});
