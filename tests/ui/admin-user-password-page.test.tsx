import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The admin password editor is a route with inline validation and server-owned 2FA rules. */

const SRC = join(import.meta.dir, "..", "..", "src");
const read = (file: string) => readFileSync(join(SRC, file), "utf8");

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { ChangePasswordForm } = await import("@/pages/admin/users/$id/components/change-password-form");

afterEach(cleanup);
afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	unregisterDom();
});

function fill(view: ReturnType<typeof render>, password: string, confirm: string) {
	fireEvent.change(view.getByLabelText("New password"), { target: { value: password } });
	fireEvent.change(view.getByLabelText("Repeat password"), { target: { value: confirm } });
}

describe("admin password-change route", () => {
	test("the account links to the route, which explains 2FA and revocation", () => {
		expect(read("pages/admin/users/$id/page.tsx")).toContain('to: "/admin/users/$id/password"');
		expect(read("routes/admin/users/$id_.password.tsx")).toContain('createFileRoute("/admin/users/$id_/password")');
		const page = read("pages/admin/users/$id/password-change-page.tsx");

		expect(page).toContain("AdminEditorPage");
		expect(page).toContain("admin_users_password_2fa_note");
		expect(page).toContain("admin_users_set_password_desc");
		expect(page).not.toContain('from "@/components/ui/dialog"');
	});

	test("the form has no dialog role and labels both password inputs", () => {
		const view = render(<ChangePasswordForm onSubmit={() => Promise.resolve()} onCancel={() => undefined} isPending={false} />);

		expect(view.queryByRole("dialog")).toBeNull();
		expect(view.getByLabelText("New password")).toBeTruthy();
		expect(view.getByLabelText("Repeat password")).toBeTruthy();
	});
});

describe("admin password-change validation", () => {
	test("sends only the new password after the length and match checks pass", async () => {
		const onSubmit = mock<(body: unknown) => Promise<unknown>>(() => Promise.resolve());
		const onCancel = mock();
		const view = render(<ChangePasswordForm onSubmit={onSubmit} onCancel={onCancel} isPending={false} />);

		fill(view, "long-password", "long-password");
		fireEvent.click(view.getByRole("button", { name: "Change password" }));

		await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ newPassword: "long-password" }));
		await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
	});

	test("rejects a short password before any request", async () => {
		const onSubmit = mock<(body: unknown) => Promise<unknown>>(() => Promise.resolve());
		const view = render(<ChangePasswordForm onSubmit={onSubmit} onCancel={() => undefined} isPending={false} />);

		fill(view, "short", "short");
		fireEvent.submit(view.container.querySelector("form") as HTMLFormElement);

		await waitFor(() => expect(view.getByRole("alert").textContent).toContain("at least 8 characters"));
		expect(onSubmit).not.toHaveBeenCalled();
	});

	test("rejects mismatched passwords before any request", async () => {
		const onSubmit = mock<(body: unknown) => Promise<unknown>>(() => Promise.resolve());
		const view = render(<ChangePasswordForm onSubmit={onSubmit} onCancel={() => undefined} isPending={false} />);

		fill(view, "first-password", "second-password");
		fireEvent.submit(view.container.querySelector("form") as HTMLFormElement);

		await waitFor(() => expect(view.getByRole("alert").textContent).toBe("The passwords do not match."));
		expect(onSubmit).not.toHaveBeenCalled();
	});
});
