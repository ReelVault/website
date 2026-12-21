import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Creating a user is a full page: the list links to the route and the form submits one payload. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { CreateUserForm } = await import("@/pages/admin/users/components/create-user-form");

afterEach(cleanup);
registerDomSuite();

function fillForm(view: ReturnType<typeof render>) {
	fireEvent.change(view.getByLabelText("Name"), { target: { value: "Ada Lovelace" } });
	fireEvent.change(view.getByLabelText("E-mail"), { target: { value: "ada@example.com" } });
	fireEvent.change(view.getByLabelText("Password"), { target: { value: "correct-horse" } });
}

describe("admin create-user route", () => {
	test("the editor form has no dialog role, only the shared form sections", () => {
		const view = render(<CreateUserForm onCreate={() => Promise.resolve(true)} onCancel={() => undefined} isCreating={false} />);

		expect(view.queryByRole("dialog")).toBeNull();
		expect(view.getByText("Identity")).toBeTruthy();
		expect(view.getByText("Role & permissions")).toBeTruthy();
		expect(view.getByText("Initial security")).toBeTruthy();
		expect(view.getByText("Ready to create")).toBeTruthy();
	});
});

describe("admin create-user form", () => {
	test("submits the trimmed identity, initial password and default role", async () => {
		const onCreate = mock<(body: unknown) => Promise<boolean>>(() => Promise.resolve(true));
		const view = render(<CreateUserForm onCreate={onCreate} onCancel={() => undefined} isCreating={false} />);

		fillForm(view);
		fireEvent.click(view.getByRole("button", { name: "Create account" }));

		await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
		expect(onCreate).toHaveBeenCalledWith({
			name: "Ada Lovelace",
			email: "ada@example.com",
			password: "correct-horse",
			role: "user",
		});
	});

	test("trims a padded e-mail at the form boundary before validating and submitting", async () => {
		const onCreate = mock<(body: unknown) => Promise<boolean>>(() => Promise.resolve(true));
		const view = render(<CreateUserForm onCreate={onCreate} onCancel={() => undefined} isCreating={false} />);

		fireEvent.change(view.getByLabelText("Name"), { target: { value: "Ada Lovelace" } });
		fireEvent.change(view.getByLabelText("E-mail"), { target: { value: "  ada@example.com  " } });
		fireEvent.change(view.getByLabelText("Password"), { target: { value: "correct-horse" } });
		fireEvent.click(view.getByRole("button", { name: "Create account" }));

		await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
		expect(onCreate).toHaveBeenCalledWith({
			name: "Ada Lovelace",
			email: "ada@example.com",
			password: "correct-horse",
			role: "user",
		});
	});

	test("blocks an empty submit and shows inline validation", async () => {
		const onCreate = mock<(body: unknown) => Promise<boolean>>(() => Promise.resolve(true));
		const view = render(<CreateUserForm onCreate={onCreate} onCancel={() => undefined} isCreating={false} />);
		const submit = view.getByRole("button", { name: "Create account" }) as HTMLButtonElement;

		expect(submit.disabled).toBe(true);
		fireEvent.submit(view.container.querySelector("form") as HTMLFormElement);

		await waitFor(() => expect(view.getAllByText("Enter a name").length).toBeGreaterThan(0));
		expect(view.getAllByText("Enter an e-mail address").length).toBeGreaterThan(0);
		expect(view.getAllByText("Enter a password of at least 8 characters").length).toBeGreaterThan(0);
		expect(onCreate).not.toHaveBeenCalled();
	});

	test("an invalid e-mail format is rejected inline before the server is called", () => {
		const onCreate = mock<(body: unknown) => Promise<boolean>>(() => Promise.resolve(true));
		const view = render(<CreateUserForm onCreate={onCreate} onCancel={() => undefined} isCreating={false} />);
		const email = view.getByLabelText("E-mail") as HTMLInputElement;

		fireEvent.change(view.getByLabelText("Name"), { target: { value: "Ada Lovelace" } });
		fireEvent.change(email, { target: { value: "not-an-email" } });
		fireEvent.change(view.getByLabelText("Password"), { target: { value: "correct-horse" } });
		fireEvent.blur(email);

		expect(email.getAttribute("aria-invalid")).toBe("true");
		expect(document.getElementById("create-user-email-error")?.textContent).toBe("Enter a valid e-mail address.");
		expect((view.getByRole("button", { name: "Create account" }) as HTMLButtonElement).disabled).toBe(true);
		expect(onCreate).not.toHaveBeenCalled();
	});

	test("rejects an e-mail format the server contract refuses, such as a single-label domain", () => {
		const onCreate = mock<(body: unknown) => Promise<boolean>>(() => Promise.resolve(true));
		const view = render(<CreateUserForm onCreate={onCreate} onCancel={() => undefined} isCreating={false} />);
		const email = view.getByLabelText("E-mail") as HTMLInputElement;

		fireEvent.change(view.getByLabelText("Name"), { target: { value: "Ada Lovelace" } });
		fireEvent.change(email, { target: { value: "ada@localhost" } });
		fireEvent.change(view.getByLabelText("Password"), { target: { value: "correct-horse" } });
		fireEvent.blur(email);

		expect(email.getAttribute("aria-invalid")).toBe("true");
		expect(document.getElementById("create-user-email-error")?.textContent).toBe("Enter a valid e-mail address.");
		expect((view.getByRole("button", { name: "Create account" }) as HTMLButtonElement).disabled).toBe(true);
		expect(onCreate).not.toHaveBeenCalled();
	});

	test("blur on an empty field shows its error live, and typing clears it", () => {
		const view = render(<CreateUserForm onCreate={() => Promise.resolve(true)} onCancel={() => undefined} isCreating={false} />);
		const name = view.getByLabelText("Name") as HTMLInputElement;

		fireEvent.blur(name);

		expect(name.getAttribute("aria-invalid")).toBe("true");
		expect(name.getAttribute("aria-describedby")).toBe("create-user-name-error");
		expect(document.getElementById("create-user-name-error")?.textContent).toBe("Enter a name");

		fireEvent.change(name, { target: { value: "Ada" } });
		expect(document.getElementById("create-user-name-error")).toBeNull();
		expect(name.getAttribute("aria-invalid")).toBe("false");
	});

	test("keeps typed values and reports failure without navigating away", async () => {
		const onCreate = mock<(body: unknown) => Promise<boolean>>(() => Promise.resolve(false));
		const view = render(<CreateUserForm onCreate={onCreate} onCancel={() => undefined} isCreating={false} />);

		fillForm(view);
		fireEvent.click(view.getByRole("button", { name: "Create account" }));

		await waitFor(() => expect(view.getByText("Could not create the account.")).toBeTruthy());
		expect((view.getByLabelText("Name") as HTMLInputElement).value).toBe("Ada Lovelace");
	});

	test("shows server field errors next to the offending field", async () => {
		const { ReelVaultError } = await import("@reelvault/sdk/client");
		const serverError = new ReelVaultError(
			400,
			"Bad Request",
			{ code: "validation.invalid_request", details: [{ path: "/email", message: "Invalid email format" }] },
			"/v1/admin/users",
		);
		const view = render(
			<CreateUserForm onCreate={() => Promise.resolve(false)} onCancel={() => undefined} isCreating={false} serverError={serverError} />,
		);

		expect(view.getByText("Invalid email format")).toBeTruthy();
		expect((view.getByLabelText("E-mail") as HTMLInputElement).getAttribute("aria-invalid")).toBe("true");
	});
});
