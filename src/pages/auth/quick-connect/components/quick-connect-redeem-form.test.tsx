import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * A voucher link (`#redeem=`) pre-fills the redeem field. The field shows the code formatted, and the
 * sign-in button is enabled only for a complete code, so one tap signs the device in.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the form.
ensureDom();
registerDomSuite();

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { QuickConnectRedeemForm } = await import("@/pages/auth/quick-connect/components/quick-connect-redeem-form");

overwriteGetLocale(() => "en");

const SIGN_IN_BUTTON = "Sign in with code";

function renderRedeemForm(initialCode: string, onRedeem: (code: string) => Promise<void> | void = () => undefined) {
	return render(
		<QuickConnectRedeemForm
			initialCode={initialCode}
			onRedeem={onRedeem}
			isPending={false}
			error={null}
			errorTitle="Login error"
			description="Enter the code generated on another device."
			onSwitchToPair={() => undefined}
			switchLabel="Show this device's QR code"
			switchIcon={null}
		/>,
	);
}

afterEach(() => {
	cleanup();
});

describe("redeem form pre-filled from a voucher link", () => {
	test("shows a complete code from the link formatted and enables the sign-in button", () => {
		const view = renderRedeemForm("AB2C-9FGH");

		expect((view.getByRole("textbox") as HTMLInputElement).value).toBe("AB2C-9FGH");
		expect(view.getByRole("button", { name: SIGN_IN_BUTTON }).hasAttribute("disabled")).toBe(false);
	});

	test("formats a raw code from the link, lowercase and without the dash", () => {
		const view = renderRedeemForm("ab2c9fgh");

		expect((view.getByRole("textbox") as HTMLInputElement).value).toBe("AB2C-9FGH");
		expect(view.getByRole("button", { name: SIGN_IN_BUTTON }).hasAttribute("disabled")).toBe(false);
	});

	test("keeps the sign-in button disabled when the link carries an incomplete code", () => {
		const view = renderRedeemForm("AB2C-9FG");

		expect(view.getByRole("button", { name: SIGN_IN_BUTTON }).hasAttribute("disabled")).toBe(true);
	});

	test("keeps the sign-in button disabled when the link carries a character the server never issues", () => {
		const view = renderRedeemForm("AB1C-2D9Z");

		expect((view.getByRole("textbox") as HTMLInputElement).value).toBe("ABC2-D9Z");
		expect(view.getByRole("button", { name: SIGN_IN_BUTTON }).hasAttribute("disabled")).toBe(true);
	});

	test("submitting with Enter does nothing until the code is complete", () => {
		const onRedeem = mock((_code: string) => undefined);
		const view = renderRedeemForm("AB2C-9FG", onRedeem);
		const input = view.getByRole("textbox");
		const form = input.closest("form");
		expect(form).not.toBeNull();

		fireEvent.submit(form as HTMLFormElement);
		expect(onRedeem).not.toHaveBeenCalled();

		fireEvent.change(input, { target: { value: "AB2C-9FGH" } });
		fireEvent.submit(form as HTMLFormElement);
		expect(onRedeem).toHaveBeenCalledTimes(1);
		expect(onRedeem).toHaveBeenCalledWith("AB2C-9FGH");
	});
});
