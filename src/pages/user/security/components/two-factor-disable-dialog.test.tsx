import { afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** A failed 2FA disable must tell the user why the dialog stayed open. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const disableMutation = mock((_input: { password: string }) => Promise.resolve());

await mock.module("@/client/hooks/use-two-factor", () => ({
	useTwoFactor: () => ({ disableMutation: { mutateAsync: disableMutation, isPending: false } }),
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

const { TwoFactorDisableDialog } = await import("@/pages/user/security/components/two-factor-disable-dialog");

afterEach(() => {
	cleanup();
	disableMutation.mockReset();
	disableMutation.mockImplementation(() => Promise.resolve());
});
registerDomSuite(() => mock.restore());

describe("two-factor disable dialog", () => {
	test("shows a failed disable next to the password field", async () => {
		const { ReelVaultError } = await import("@reelvault/sdk/client");
		disableMutation.mockImplementation(() =>
			Promise.reject(new ReelVaultError(400, "Bad Request", { code: "auth.invalid_password" }, "/v1/me/two-factor/disable")),
		);
		const view = render(<TwoFactorDisableDialog open onOpenChange={() => undefined} />);
		const input = view.getByLabelText("Account password") as HTMLInputElement;

		fireEvent.change(input, { target: { value: "wrong-password" } });
		fireEvent.click(view.getByRole("button", { name: "Confirm disabling" }));

		await waitFor(() => expect(view.getByRole("alert")).toBeTruthy());
		expect(input.getAttribute("aria-invalid")).toBe("true");
	});
});
