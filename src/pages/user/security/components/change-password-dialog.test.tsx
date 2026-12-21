import { afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The change-password dialog requires the shared minimum password length before submitting. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const changePassword = mock((_input: { currentPassword: string; newPassword: string }) => Promise.resolve());

await mock.module("@/client/hooks/use-change-password", () => ({
	useChangePassword: () => ({ mutateAsync: changePassword, isPending: false }),
}));

function DialogStub({ open, children }: { open?: boolean; children?: ReactNode }) {
	return open ? <div>{children}</div> : null;
}

function Passthrough({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

await mock.module("@/components/ui/dialog", () => ({
	Dialog: DialogStub,
	DialogContent: Passthrough,
	DialogDescription: Passthrough,
	DialogFooter: Passthrough,
	DialogHeader: Passthrough,
	DialogTitle: Passthrough,
}));

const { ChangePasswordDialog } = await import("@/pages/user/security/components/change-password-dialog");

afterEach(() => {
	cleanup();
	changePassword.mockReset();
	changePassword.mockImplementation(() => Promise.resolve());
});
registerDomSuite(() => mock.restore());

describe("change password dialog", () => {
	test("keeps save disabled below the shared minimum length and submits at 8 characters", async () => {
		const view = render(<ChangePasswordDialog open onOpenChange={() => undefined} />);
		const current = view.getByLabelText("Current password") as HTMLInputElement;
		const next = view.getByLabelText("New password") as HTMLInputElement;
		const confirm = view.getByLabelText("Confirm new password") as HTMLInputElement;
		const save = view.getByRole("button", { name: "Save" }) as HTMLButtonElement;

		expect(next.minLength).toBe(8);
		fireEvent.change(current, { target: { value: "old-password" } });
		fireEvent.change(next, { target: { value: "1234567" } });
		fireEvent.change(confirm, { target: { value: "1234567" } });
		expect(save.disabled).toBe(true);

		fireEvent.change(next, { target: { value: "12345678" } });
		fireEvent.change(confirm, { target: { value: "12345678" } });
		expect(save.disabled).toBe(false);
		fireEvent.click(save);

		await waitFor(() => expect(changePassword).toHaveBeenCalledWith({ currentPassword: "old-password", newPassword: "12345678" }));
	});
});
