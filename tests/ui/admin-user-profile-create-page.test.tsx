import { afterEach, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "./register-dom";

/** Profile creation is a route; the detail page links to it and the form sends PIN and policy with the name. */

const SRC = join(import.meta.dir, "..", "..", "src");
const read = (file: string) => readFileSync(join(SRC, file), "utf8");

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
	test("the detail page links to /admin/users/$id/profiles/new", () => {
		expect(read("pages/admin/users/$id/page.tsx")).toContain('to="/admin/users/$id/profiles/new"');
		expect(read("routes/admin/users/$id_.profiles.new.tsx")).toContain('createFileRoute("/admin/users/$id_/profiles/new")');
		expect(read("pages/admin/users/$id/profile-create-page.tsx")).toContain("AdminEditorPage");
		expect(read("pages/admin/users/$id/profile-create-page.tsx")).toContain('backTo="/admin/users/$id"');
	});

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
});
