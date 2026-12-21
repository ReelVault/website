import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Profile creation is a route; the detail page links to it and the form sends PIN and policy with the name. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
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

const { CreateProfileForm } = await import("@/pages/admin/users/$id/components/create-profile-form");

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

describe("admin profile-create route", () => {
	test("the form renders sections without a dialog role", () => {
		const view = render(<CreateProfileForm onCreate={() => Promise.resolve()} onCancel={() => undefined} isCreating={false} />);

		expect(view.queryByRole("dialog")).toBeNull();
		expect(view.getByText("Profile details")).toBeTruthy();
		expect(view.getByLabelText("Profile name")).toBeTruthy();
		expect(view.getByLabelText("PIN (optional)")).toBeTruthy();
		expect(view.getByRole("button", { name: "Pick policy (none)" })).toBeTruthy();
	});
});

describe("admin profile-create form", () => {
	test("the required-name error waits for blur, then clears as the name is typed", () => {
		const view = render(<CreateProfileForm onCreate={() => Promise.resolve()} onCancel={() => undefined} isCreating={false} />);
		const name = view.getByLabelText("Profile name") as HTMLInputElement;

		expect(view.queryByText("Enter a name")).toBeNull();

		fireEvent.blur(name);
		expect(view.getByText("Enter a name")).toBeTruthy();
		expect(name.getAttribute("aria-invalid")).toBe("true");
		expect(name.getAttribute("aria-describedby")).toBe("create-profile-name-error");

		fireEvent.change(name, { target: { value: "Ada" } });
		expect(view.queryByText("Enter a name")).toBeNull();
		expect(name.getAttribute("aria-invalid")).toBe("false");
	});

	test("sends the name, PIN and policy as one body", async () => {
		const onCreate = mock<(body: unknown) => Promise<unknown>>(() => Promise.resolve());
		const onCancel = mock();
		const view = render(<CreateProfileForm onCreate={onCreate} onCancel={onCancel} isCreating={false} />);

		fireEvent.change(view.getByLabelText("Profile name"), { target: { value: "  Ada  " } });
		fireEvent.change(view.getByLabelText("PIN (optional)"), { target: { value: "1234" } });
		fireEvent.click(view.getByRole("button", { name: "Pick policy (none)" }));
		fireEvent.click(view.getByRole("button", { name: "Create profile" }));

		await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
		expect(onCreate).toHaveBeenCalledWith({ name: "Ada", pin: "1234", policyId: "policy-kids" });
		await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
	});

	test("omits an empty PIN and an unpicked policy, and refuses an empty name", async () => {
		const onCreate = mock<(body: unknown) => Promise<unknown>>(() => Promise.resolve());
		const view = render(<CreateProfileForm onCreate={onCreate} onCancel={() => undefined} isCreating={false} />);

		expect((view.getByRole("button", { name: "Create profile" }) as HTMLButtonElement).disabled).toBe(true);
		fireEvent.change(view.getByLabelText("Profile name"), { target: { value: "Grace" } });
		fireEvent.click(view.getByRole("button", { name: "Create profile" }));

		await waitFor(() => expect(onCreate).toHaveBeenCalledWith({ name: "Grace" }));
	});

	test("blocks a non-empty invalid PIN and explains the rule after blur, while an empty PIN stays valid", () => {
		const onCreate = mock<(body: unknown) => Promise<unknown>>(() => Promise.resolve());
		const view = render(<CreateProfileForm onCreate={onCreate} onCancel={() => undefined} isCreating={false} />);
		const pin = view.getByLabelText("PIN (optional)") as HTMLInputElement;
		const submit = view.getByRole("button", { name: "Create profile" }) as HTMLButtonElement;

		fireEvent.change(view.getByLabelText("Profile name"), { target: { value: "Ada" } });
		expect(submit.disabled).toBe(false);

		fireEvent.change(pin, { target: { value: "12" } });
		expect(submit.disabled).toBe(true);
		fireEvent.blur(pin);

		expect(view.getByText("Enter a PIN code (4–8 digits).")).toBeTruthy();
		expect(pin.getAttribute("aria-invalid")).toBe("true");
		expect(onCreate).not.toHaveBeenCalled();
	});

	test("keeps the form open and shows a server field error next to the PIN", async () => {
		const { ReelVaultError } = await import("@reelvault/sdk/client");
		const onCreate = mock(() =>
			Promise.reject(
				new ReelVaultError(
					400,
					"Bad Request",
					{ code: "validation.invalid_request", details: [{ path: "/pin", message: "PIN must be digits" }] },
					"/v1/admin/users/u1/profiles",
				),
			),
		);
		const onCancel = mock();
		const view = render(<CreateProfileForm onCreate={onCreate} onCancel={onCancel} isCreating={false} />);

		fireEvent.change(view.getByLabelText("Profile name"), { target: { value: "Ada" } });
		fireEvent.change(view.getByLabelText("PIN (optional)"), { target: { value: "1234" } });
		fireEvent.click(view.getByRole("button", { name: "Create profile" }));

		await waitFor(() => expect(view.getByText("PIN must be digits")).toBeTruthy());
		expect((view.getByLabelText("PIN (optional)") as HTMLInputElement).getAttribute("aria-invalid")).toBe("true");
		expect(onCancel).not.toHaveBeenCalled();
	});
});
