import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** The register page sets the document title like every other auth page. */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter({ useNavigate: () => mock(() => Promise.resolve()) });

let registerPending = false;
const registerMutateAsync = mock(() => {
	registerPending = true;

	return new Promise(() => {
		// Never settles: the registration stays pending for the whole test.
	});
});

await mock.module("@/client/hooks/use-auth", () => ({
	useRegister: () => ({
		mutateAsync: registerMutateAsync,
		isError: false,
		isPending: registerPending,
		error: null,
	}),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { default: RegisterPage } = await import("@/pages/auth/register/register-page");

afterEach(() => {
	cleanup();
	registerPending = false;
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
});
