import { afterEach, describe, expect, mock, test } from "bun:test";

import type { Profile } from "@reelvault/sdk";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * Unlocking a profile compares against the stored hash, so legacy letter PINs
 * created before the digit-only rule must still reach the switch request.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const switchProfile = mock((_input: { profileId: string; pin?: string }) => Promise.resolve());

await mock.module("@/client/hooks/use-profiles", () => ({
	useSwitchProfile: () => ({ mutateAsync: switchProfile, isPending: false }),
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
	DialogHeader: Passthrough,
	DialogDescription: Passthrough,
	DialogTitle: Passthrough,
}));

const { PinVerificationModal } = await import("@/pages/auth/profiles/components/pin-verification.modal");

const PROFILE: Profile = {
	id: "profile-1",
	userId: "user-1",
	name: "Anna",
	avatarUrl: null,
	hasPin: true,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

afterEach(() => {
	cleanup();
	switchProfile.mockReset();
	switchProfile.mockImplementation(() => Promise.resolve());
});
registerDomSuite(() => mock.restore());

describe("profile unlock PIN", () => {
	test("accepts a legacy letter PIN without stripping characters", async () => {
		const onSuccess = mock();
		const view = render(<PinVerificationModal profile={PROFILE} isOpen onClose={() => undefined} onSuccess={onSuccess} />);
		const input = view.getByLabelText("PIN code") as HTMLInputElement;

		expect(input.getAttribute("inputmode")).toBe("numeric");
		expect(input.getAttribute("enterkeyhint")).toBe("done");
		fireEvent.change(input, { target: { value: "ab12" } });
		expect(input.value).toBe("ab12");
		fireEvent.click(view.getByRole("button", { name: "Unlock" }));

		await waitFor(() => expect(switchProfile).toHaveBeenCalledWith({ profileId: "profile-1", pin: "ab12" }));
		await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
	});

	test("rejects a PIN shorter than 4 characters before calling the server", async () => {
		const view = render(<PinVerificationModal profile={PROFILE} isOpen onClose={() => undefined} onSuccess={() => undefined} />);
		const input = view.getByLabelText("PIN code") as HTMLInputElement;

		fireEvent.change(input, { target: { value: "ab" } });
		fireEvent.click(view.getByRole("button", { name: "Unlock" }));

		await waitFor(() => expect(view.getByText("Enter the profile PIN (4–8 characters).")).toBeTruthy());
		expect(switchProfile).not.toHaveBeenCalled();
	});

	test("rejects a PIN longer than 8 characters before calling the server", async () => {
		const view = render(<PinVerificationModal profile={PROFILE} isOpen onClose={() => undefined} onSuccess={() => undefined} />);
		const input = view.getByLabelText("PIN code") as HTMLInputElement;

		expect(input.maxLength).toBe(8);
		// The input caps typing at 8 characters; drop the cap to exercise the validator with a longer PIN.
		input.removeAttribute("maxlength");
		fireEvent.change(input, { target: { value: "123456789" } });
		fireEvent.click(view.getByRole("button", { name: "Unlock" }));

		await waitFor(() => expect(view.getByText("Enter the profile PIN (4–8 characters).")).toBeTruthy());
		expect(switchProfile).not.toHaveBeenCalled();
	});
});
