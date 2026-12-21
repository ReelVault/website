import { afterEach, describe, expect, mock, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Saving the profile form sends only valid edits and shows a server field error beside the control. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

interface UpdateProfileInput {
	id: string;
	data: { name: string; pin?: string; policyId?: string | null };
}

const updateCalls: UpdateProfileInput[] = [];
let updateFailure: Error | null = null;

const profilesModule = await import("@/client/hooks/use-profiles");
await mock.module("@/client/hooks/use-profiles", () => ({
	...profilesModule,
	useUpdateProfile: () => ({
		mutateAsync: (input: UpdateProfileInput) => {
			updateCalls.push(input);

			return updateFailure ? Promise.reject(updateFailure) : Promise.resolve();
		},
		isPending: false,
	}),
	useUploadProfileAvatar: () => ({ mutateAsync: () => Promise.resolve({ avatarUrl: "avatar.png" }), isPending: false }),
	useProfilePinStatus: () => ({ data: { hasPin: false }, refetch: () => Promise.resolve() }),
}));

await mock.module("@/components/profile-policy-select", () => ({ ProfilePolicySelect: () => null }));
await mock.module("@/pages/user/components/user-avatar", () => ({ AvatarPicker: () => null }));

const { ProfileInfoSection } = await import("@/pages/user/settings/sections/profile-info-section");

const PROFILE = { id: "profile-1", name: "Anna", avatarUrl: null, policyId: null };

afterEach(() => {
	cleanup();
	updateCalls.length = 0;
	updateFailure = null;
});
registerDomSuite(() => mock.restore());

function renderSection() {
	return render(<ProfileInfoSection profile={PROFILE} />);
}

describe("ProfileInfoSection", () => {
	test("sends the trimmed name and digit-only PIN, then clears the PIN field", async () => {
		const view = renderSection();
		const pin = view.getByLabelText("New PIN (optional)") as HTMLInputElement;

		fireEvent.change(view.getByLabelText("Display name"), { target: { value: "  Renamed  " } });
		fireEvent.change(pin, { target: { value: "12ab34" } });
		expect(pin.value).toBe("1234");

		fireEvent.click(view.getByRole("button", { name: "Save profile" }));

		await waitFor(() => expect(updateCalls).toEqual([{ id: "profile-1", data: { name: "Renamed", pin: "1234" } }]));
		await waitFor(() => expect((view.getByLabelText("New PIN (optional)") as HTMLInputElement).value).toBe(""));
	});

	test("shows server field errors beside the name and PIN controls", async () => {
		updateFailure = new ReelVaultError(
			400,
			"Bad Request",
			{
				code: "validation.invalid_request",
				details: [
					{ path: "/name", message: "Name is not allowed" },
					{ path: "/pin", message: "PIN must be digits" },
				],
			},
			"/v1/profiles/profile-1",
		);
		const view = renderSection();
		const name = view.getByLabelText("Display name") as HTMLInputElement;
		const pin = view.getByLabelText("New PIN (optional)") as HTMLInputElement;

		fireEvent.change(name, { target: { value: "Renamed" } });
		fireEvent.change(pin, { target: { value: "1234" } });
		fireEvent.click(view.getByRole("button", { name: "Save profile" }));

		await waitFor(() => expect(view.getByText("Name is not allowed")).toBeTruthy());
		expect(view.getByText("PIN must be digits")).toBeTruthy();
		expect(name.getAttribute("aria-invalid")).toBe("true");
		expect(name.getAttribute("aria-describedby")).toBe("profile-name-error");
		expect(pin.getAttribute("aria-invalid")).toBe("true");
		expect(pin.getAttribute("aria-describedby")).toBe("profile-pin-error");
	});

	test("blocks saving a partial PIN and explains the rule", () => {
		const view = renderSection();
		const pin = view.getByLabelText("New PIN (optional)") as HTMLInputElement;
		const save = view.getByRole("button", { name: "Save profile" }) as HTMLButtonElement;

		fireEvent.change(pin, { target: { value: "12" } });

		expect(save.disabled).toBe(true);
		expect(view.getByRole("alert").textContent).toContain("Enter a PIN code (4–8 digits).");
		expect(updateCalls).toHaveLength(0);
	});
});
