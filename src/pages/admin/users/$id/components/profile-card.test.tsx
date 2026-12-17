import { afterEach, describe, expect, mock, test } from "bun:test";
import type { AdminUserProfile } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Editing a profile sends only changed fields and surfaces a rejected save beside the field. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

function ConfirmActionStub({ trigger }: { trigger: ReactNode }) {
	return <>{trigger}</>;
}

function ProfilePolicySelectStub({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
	return (
		<button type="button" onClick={() => onChange("policy-adults")}>
			Pick policy ({value ?? "none"})
		</button>
	);
}

await mock.module("@/components/confirm-action", () => ({
	ConfirmAction: ConfirmActionStub,
}));
await mock.module("@/pages/admin/users/$id/components/profile-preferences-editor", () => ({
	ProfilePreferencesEditor: () => null,
}));
await mock.module("@/components/profile-policy-select", () => ({
	ProfilePolicySelect: ProfilePolicySelectStub,
}));

const { ProfileCard } = await import("@/pages/admin/users/$id/components/profile-card");

const PROFILE: AdminUserProfile = {
	id: "profile-1",
	userId: "user-1",
	name: "Anna",
	avatarUrl: null,
	hasPin: false,
	policyId: null,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

afterEach(cleanup);
registerDomSuite(() => mock.restore());

function renderCard(onSave: (input: { profileId: string; body: unknown }) => Promise<unknown>) {
	return render(
		<ProfileCard userId="user-1" profile={PROFILE} onSave={onSave} onDelete={() => Promise.resolve()} disabled={false} isSaving={false} />,
	);
}

describe("admin profile card editing", () => {
	test("sends the changed name and digit-only PIN, then clears the PIN field", async () => {
		const onSave = mock(() => Promise.resolve());
		const view = renderCard(onSave);
		const pin = view.getByLabelText("New PIN") as HTMLInputElement;

		fireEvent.change(view.getByLabelText("Profile name"), { target: { value: "  Renamed  " } });
		fireEvent.change(pin, { target: { value: "12ab34" } });
		expect(pin.value).toBe("1234");
		fireEvent.click(view.getByRole("button", { name: "Save profile" }));

		await waitFor(() => expect(onSave).toHaveBeenCalledWith({ profileId: "profile-1", body: { name: "Renamed", pin: "1234" } }));
		await waitFor(() => expect((view.getByLabelText("New PIN") as HTMLInputElement).value).toBe(""));
	});

	test("shows a server field error next to the PIN and keeps the form open", async () => {
		const onSave = mock(() =>
			Promise.reject(
				new ReelVaultError(
					400,
					"Bad Request",
					{ code: "validation.invalid_request", details: [{ path: "/pin", message: "PIN must be digits" }] },
					"/v1/admin/users/user-1/profiles/profile-1",
				),
			),
		);
		const view = renderCard(onSave);
		const pin = view.getByLabelText("New PIN") as HTMLInputElement;

		fireEvent.change(pin, { target: { value: "1234" } });
		fireEvent.click(view.getByRole("button", { name: "Save profile" }));

		await waitFor(() => expect(view.getByText("PIN must be digits")).toBeTruthy());
		expect(pin.getAttribute("aria-invalid")).toBe("true");
		expect(pin.value).toBe("1234");
	});

	test("blocks saving an invalid PIN and explains the rule after blur", () => {
		const onSave = mock(() => Promise.resolve());
		const view = renderCard(onSave);
		const pin = view.getByLabelText("New PIN") as HTMLInputElement;
		const save = view.getByRole("button", { name: "Save profile" }) as HTMLButtonElement;

		fireEvent.change(pin, { target: { value: "12" } });
		expect(save.disabled).toBe(true);
		fireEvent.blur(pin);

		expect(view.getByText("Enter a PIN code (4–8 digits).")).toBeTruthy();
		expect(pin.getAttribute("aria-invalid")).toBe("true");
		expect(onSave).not.toHaveBeenCalled();
	});
});
