import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** The register page sets the document title like every other auth page. */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter({ useNavigate: () => mock(() => Promise.resolve()) });

await mock.module("@/client/hooks/use-auth", () => ({
	useRegister: () => ({
		mutateAsync: mock(() => Promise.resolve()),
		isError: false,
		isPending: false,
		error: null,
	}),
}));

const { cleanup, render } = await import("@testing-library/react");
const { default: RegisterPage } = await import("@/pages/auth/register/register-page");

afterEach(() => {
	cleanup();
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
});
