import { afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The self-service create form owns the policy id that reaches the create
 * mutation: none is sent until the user picks a policy.
 */

ensureDom();

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

const createProfile = mock((_input: { name: string; policyId?: string }) => Promise.resolve());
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

// Base UI's Select is not drivable in this DOM; the stub stands in for the
// picker and hands the form the id a user would choose.
function ProfilePolicySelectStub({ value, onChange }: { value: string | null; onChange: (policyId: string | null) => void }) {
	return (
		<button type="button" onClick={() => onChange("policy-kids")}>
			Pick policy ({value ?? "none"})
		</button>
	);
}

await mock.module("@/components/profile-policy-select", () => ({ ProfilePolicySelect: ProfilePolicySelectStub }));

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

registerDomSuite(() => {
	mock.restore();
});

describe("create-profile policy", () => {
	test("sends no policy when none is picked", async () => {
		const view = render(<CreateProfilePage />);
		fireEvent.click(view.getByRole("button", { name: "Set name" }));
		fireEvent.click(view.getByRole("button", { name: "Save profile" }));
		await settle();

		expect(createProfile.mock.calls[0]?.[0]).not.toHaveProperty("policyId");
	});

	test("sends the picked policy id", async () => {
		const view = render(<CreateProfilePage />);
		fireEvent.click(view.getByRole("button", { name: "Set name" }));
		fireEvent.click(view.getByRole("button", { name: "Pick policy (none)" }));
		fireEvent.click(view.getByRole("button", { name: "Save profile" }));
		await settle();

		expect(createProfile.mock.calls[0]?.[0]).toMatchObject({ name: "Little Anna", policyId: "policy-kids" });
	});
});
