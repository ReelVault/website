import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** Creating a user is a full page: the list links to the route and the form submits one payload. */

const SRC = join(import.meta.dir, "..", "..", "src");
const read = (file: string) => readFileSync(join(SRC, file), "utf8");

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { CreateUserForm } = await import("@/pages/admin/users/components/create-user-form");

afterEach(cleanup);
afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	unregisterDom();
});

function fillForm(view: ReturnType<typeof render>) {
	fireEvent.change(view.getByLabelText("Name"), { target: { value: "Ada Lovelace" } });
	fireEvent.change(view.getByLabelText("E-mail"), { target: { value: "ada@example.com" } });
	fireEvent.change(view.getByLabelText("Password"), { target: { value: "correct-horse" } });
}

describe("admin create-user route", () => {
	test("the list links to /admin/users/new and the route loads the editor page", () => {
		expect(read("pages/admin/users/components/user-filter-bar.tsx")).toContain('<Link to="/admin/users/new" />');
		expect(read("routes/admin/users/new.tsx")).toContain('createFileRoute("/admin/users/new")');
		expect(read("routes/admin/users/new.tsx")).toContain("user-create-page");
		expect(read("pages/admin/users/user-create-page.tsx")).toContain("AdminEditorPage");
		expect(read("pages/admin/users/user-create-page.tsx")).toContain('backTo="/admin/users"');
	});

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

	test("keeps typed values and reports failure without navigating away", async () => {
		const onCreate = mock<(body: unknown) => Promise<boolean>>(() => Promise.resolve(false));
		const view = render(<CreateUserForm onCreate={onCreate} onCancel={() => undefined} isCreating={false} />);

		fillForm(view);
		fireEvent.click(view.getByRole("button", { name: "Create account" }));

		await waitFor(() => expect(view.getByText("Failed to create the account.")).toBeTruthy());
		expect((view.getByLabelText("Name") as HTMLInputElement).value).toBe("Ada Lovelace");
	});
});
