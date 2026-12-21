import { afterEach, describe, expect, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Only a mapped error whose field is rendered may replace the generic auth error banner. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { LoginCredentialsForm } = await import("@/pages/auth/login/components/login-credentials-form");

afterEach(cleanup);
registerDomSuite();

function serverError(path: string, message: string): ReelVaultError {
	return new ReelVaultError(400, "Bad Request", { code: "validation.invalid_request", details: [{ path, message }] }, "/v1/auth");
}

function renderForm(error: ReelVaultError): ReturnType<typeof render> {
	return render(
		<LoginCredentialsForm error={error} isPending={false} onSubmit={() => Promise.resolve()} onQuickConnect={() => undefined} />,
	);
}

describe("login credentials form field errors", () => {
	test("shows the generic error when the server names a field this form does not render", () => {
		const view = renderForm(serverError("/username", "Unknown field error"));

		expect(view.getByText("Authorization error")).toBeTruthy();
		expect(view.queryByText("Unknown field error")).toBeNull();
	});

	test("shows a rendered field error next to the field and hides the generic error", () => {
		const view = renderForm(serverError("/email", "Invalid email format"));

		expect(view.getByText("Invalid email format")).toBeTruthy();
		expect((view.getByLabelText("Email address") as HTMLInputElement).getAttribute("aria-invalid")).toBe("true");
		expect(view.queryByText("Authorization error")).toBeNull();
	});
});
