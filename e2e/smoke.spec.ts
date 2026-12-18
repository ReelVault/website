import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

// The two bootstrap states the shell must render before anything else: a
// signed-out visitor reaches the login screen, a failing server reaches the
// retryable unreachable screen instead of a blank page or a login form.
// Signed-in flows live in auth.spec.ts.

const SERVER_ERROR = { code: "server_error", message: "Internal server error" };

test("shows the login screen for a signed-out bootstrap", async ({ page }) => {
	await mockApi(page);

	await page.goto("/");

	// A cold deep link arrives with the guard's `reason`/`redirect` search params; the path is the contract.
	await expect(page).toHaveURL((url) => url.pathname === "/auth/login");
	await expect(page.getByRole("heading", { exact: true, name: "Welcome." })).toBeVisible();
	await expect(page.getByLabel("Email address", { exact: true })).toBeVisible();
	await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
	await expect(page.getByRole("button", { exact: true, name: "Sign in" })).toBeVisible();
});

test("shows the server-unreachable state when bootstrap fails", async ({ page }) => {
	await mockApi(page, {
		routes: {
			"/v1/server": { body: SERVER_ERROR, status: 500 },
			"/v1/setup": { body: SERVER_ERROR, status: 500 },
		},
	});

	await page.goto("/");

	await expect(page.getByText("Server unreachable", { exact: true })).toBeVisible();
	await expect(page.getByRole("button", { exact: true, name: "Try again" })).toBeVisible();
	await expect(page.getByLabel("Email address")).toHaveCount(0);
});
