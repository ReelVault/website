import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** The register page sets the document title like every other auth page. */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter({ useNavigate: () => mock(() => Promise.resolve()) });

let registerPending = false;
let registerError: Error | null = null;
const registerMutateAsync = mock(() => {
	registerPending = true;

	return new Promise(() => {
		// Never settles: the registration stays pending for the whole test.
	});
});

await mock.module("@/client/hooks/use-auth", () => ({
	useRegister: () => ({
		mutateAsync: registerMutateAsync,
		isError: registerError !== null,
		isPending: registerPending,
		error: registerError,
	}),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { default: RegisterPage } = await import("@/pages/auth/register/register-page");

afterEach(() => {
	cleanup();
	registerPending = false;
	registerError = null;
	registerMutateAsync.mockClear();
	document.title = "";
});

afterAll(() => {
	document.title = "";
});

registerDomSuite();

describe("register page title", () => {
	test("sets the document title on mount", () => {
		render(<RegisterPage />);

		expect(document.title).toBe("Create account · ReelVault");
	});

	test("enforces the shared minimum password length and explains it beside the field", () => {
		const view = render(<RegisterPage />);
		const password = view.getByLabelText("Password") as HTMLInputElement;

		expect(password.minLength).toBe(8);
		expect(view.getByText("Minimum 8 characters.")).toBeTruthy();
	});

	test("a second submit while the first registration is pending does not register twice", () => {
		const view = render(<RegisterPage />);
		const form = view.container.querySelector("form");
		expect(form).not.toBeNull();

		fireEvent.submit(form as HTMLFormElement);
		expect(registerMutateAsync).toHaveBeenCalledTimes(1);

		// The pending mutation re-renders the page with `isPending` set, as
		// React Query does after the first submit starts.
		view.rerender(<RegisterPage />);
		fireEvent.submit(form as HTMLFormElement);
		expect(registerMutateAsync).toHaveBeenCalledTimes(1);
	});

	test("shows the generic error when a mapped field is not rendered on this form", () => {
		registerError = new ReelVaultError(
			400,
			"Bad Request",
			{ code: "validation.invalid_request", details: [{ path: "/inviteToken", message: "Unknown field error" }] },
			"/v1/auth/register",
		);
		const view = render(<RegisterPage />);

		expect(view.getByText("Registration error")).toBeTruthy();
		expect(view.queryByText("Unknown field error")).toBeNull();
	});
});
