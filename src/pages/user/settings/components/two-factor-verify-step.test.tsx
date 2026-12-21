import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The read-only setup secret is named as the TOTP key, like its copy button beside it. */

overwriteGetLocale(() => "en");
ensureDom();

const { cleanup, render } = await import("@testing-library/react");
const { TwoFactorVerifyStep } = await import("@/pages/user/settings/components/two-factor-verify-step");

afterEach(() => cleanup());
afterAll(() => unregisterDom());

describe("two-factor verify step", () => {
	test("the setup secret field is labelled as the TOTP key", () => {
		const view = render(
			<TwoFactorVerifyStep
				totpUri="otpauth://totp/ReelVault?secret=JBSWY3DPEHPK3PXP&issuer=ReelVault"
				isPending={false}
				onSubmit={() => undefined}
				onCancel={() => undefined}
			/>,
		);

		const secret = view.getByLabelText("TOTP key") as HTMLInputElement;
		expect(secret.value).toBe("JBSWY3DPEHPK3PXP");
		expect(secret.readOnly).toBe(true);
	});

	test("shows a failed verification next to the code field", () => {
		const view = render(
			<TwoFactorVerifyStep
				totpUri="otpauth://totp/ReelVault?secret=JBSWY3DPEHPK3PXP&issuer=ReelVault"
				isPending={false}
				error="Invalid verification code."
				onSubmit={() => undefined}
				onCancel={() => undefined}
			/>,
		);

		const code = view.getByLabelText("6-digit code from your app") as HTMLInputElement;
		expect(code.getAttribute("aria-invalid")).toBe("true");
		expect(view.getByRole("alert").textContent).toBe("Invalid verification code.");
	});
});
