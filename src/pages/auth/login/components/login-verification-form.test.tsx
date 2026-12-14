import { afterEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The submit handler itself rejects incomplete codes. The disabled button is
 * not the only way in: a programmatic or implicit submit bypasses it, and the
 * partial code must never reach the verification mutation.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the component.
ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { LoginVerificationForm } = await import("@/pages/auth/login/components/login-verification-form");

afterEach(() => cleanup());
registerDomSuite(() => mock.restore());

function makeMutation() {
	return {
		isError: false,
		isPending: false,
		error: null,
		mutateAsync: mock((_code: string) => Promise.resolve()),
	};
}

function renderForm(totpMutation = makeMutation(), backupMutation = makeMutation()) {
	const view = render(
		<LoginVerificationForm
			email="user@example.com"
			totpMutation={totpMutation}
			backupMutation={backupMutation}
			onVerified={() => undefined}
			onBack={() => undefined}
		/>,
	);
	const form = view.container.querySelector("form");
	const input = view.container.querySelector("#login-2fa-code");
	expect(form).not.toBeNull();
	expect(input).not.toBeNull();

	return { view, form: form as HTMLFormElement, input: input as HTMLInputElement, totpMutation, backupMutation };
}

function enterCode(input: HTMLInputElement, value: string) {
	fireEvent.change(input, { target: { value } });
}

describe("login verification form", () => {
	test("a submit with a partial TOTP code never reaches the mutation, a complete one does", () => {
		const { form, input, totpMutation } = renderForm();

		enterCode(input, "123");
		fireEvent.submit(form);
		expect(totpMutation.mutateAsync).not.toHaveBeenCalled();

		enterCode(input, "123456");
		fireEvent.submit(form);
		expect(totpMutation.mutateAsync).toHaveBeenCalledTimes(1);
		expect(totpMutation.mutateAsync.mock.calls[0]?.[0]).toBe("123456");
	});

	test("a submit with an empty backup code never reaches the backup mutation", () => {
		const { view, form, input, totpMutation, backupMutation } = renderForm();

		fireEvent.click(view.getByRole("button", { name: "Use a backup code" }));
		fireEvent.submit(form);
		expect(backupMutation.mutateAsync).not.toHaveBeenCalled();
		expect(totpMutation.mutateAsync).not.toHaveBeenCalled();

		enterCode(input, "abcd1234");
		fireEvent.submit(form);
		expect(backupMutation.mutateAsync).toHaveBeenCalledTimes(1);
		expect(backupMutation.mutateAsync.mock.calls[0]?.[0]).toBe("abcd1234");
	});
});
